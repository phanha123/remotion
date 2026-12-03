import {mkdirSync} from 'node:fs';
import path from 'node:path';
import type {BusPolicy, Catalog} from './catalog';
import {probeDuration, type Tools} from './conform';
import {canonicalJson, sha256} from './fingerprint';
import {busGain} from './loudness';
import {
	type Narration,
	type NarrationScene,
	writeJsonAtomic,
} from './narration';
import type {AssetFile} from './sound-assets';
import type {Anchor, Cue, SoundPlan} from './sound-plan';
import {runTool} from './tools';

export type PlacedCue = {
	cue: Cue;
	asset: AssetFile;
	bus: string;
	startMs: number;
	endMs: number;
	gainDb: number;
	loop: boolean;
	fadeInMs: number;
	fadeOutMs: number;
	duck: boolean;
};

const sceneSpan = (n: Narration, s: NarrationScene) => ({
	start: (s.fromFrame * 1000) / n.fps,
	end: ((s.fromFrame + s.durationFrames) * 1000) / n.fps,
});

const sceneOfAnchor = (
	n: Narration,
	a: Anchor,
	where: string,
): NarrationScene => {
	const scene =
		a.scene !== null
			? n.scenes.find((s) => s.id === a.scene)
			: n.scenes.find((s) => s.lines?.some((l) => l.id === a.line));
	if (!scene) {
		throw new Error(
			a.scene !== null
				? `${where}: scene "${a.scene}" is not in narration.json`
				: `${where}: line "${a.line}" is not in narration.json (rebuild narration with this engine to get line timings)`,
		);
	}

	return scene;
};

export const anchorMs = (n: Narration, a: Anchor, where: string): number => {
	const scene = sceneOfAnchor(n, a, where);
	const span = sceneSpan(n, scene);
	if (a.line !== null) {
		const line = scene.lines?.find((l) => l.id === a.line);
		if (!line) {
			throw new Error(`${where}: line "${a.line}" has no timing`);
		}

		return (
			span.start + (a.edge === 'start' ? line.startMs : line.endMs) + a.offsetMs
		);
	}

	return (a.edge === 'start' ? span.start : span.end) + a.offsetMs;
};

export const placeCues = (
	plan: SoundPlan,
	assets: Record<string, AssetFile>,
	narration: Narration,
	catalog: Catalog,
): {cues: PlacedCue[]; warnings: string[]} => {
	const {sound} = catalog.policy;
	const total = (narration.durationFrames * 1000) / narration.fps;
	const warnings: string[] = [];
	const cues = plan.cues.map((cue) => {
		const where = `cue ${cue.id}`;
		const asset = assets[cue.asset];
		const bus =
			cue.bus ?? (sound.busOfKind as Record<string, string>)[asset.kind];
		const busPolicy = sound.buses[bus] as BusPolicy;
		const startMs = Math.max(0, anchorMs(narration, cue.at, where));
		const loop = cue.loop ?? asset.loop;
		let endMs: number;
		if (cue.until !== null) {
			endMs = anchorMs(narration, cue.until, `${where}.until`);
		} else if (asset.kind === 'sfx' && !loop) {
			endMs = startMs + asset.durationSeconds * 1000;
		} else {
			endMs = sceneSpan(narration, sceneOfAnchor(narration, cue.at, where)).end;
		}

		endMs = Math.min(endMs, total);
		if (endMs <= startMs) {
			throw new Error(
				`${where} ends before it starts (${Math.round(startMs)}..${Math.round(endMs)} ms).`,
			);
		}

		const length = endMs - startMs;
		if (!loop && length > asset.durationSeconds * 1000 + 1) {
			warnings.push(
				`${where}: ${asset.id} is ${asset.durationSeconds.toFixed(1)}s but the cue lasts ${(length / 1000).toFixed(1)}s; it will stop early (set loop: true)`,
			);
		}

		if (!Number.isFinite(asset.lufs)) {
			warnings.push(
				`${where}: ${asset.id} measured as silent; no loudness normalization`,
			);
		}

		const gainDb = Math.min(
			24,
			busGain(
				{integrated: asset.lufs, truePeak: asset.truePeak},
				busPolicy.targetLufs,
				busPolicy.peakCeiling,
			) + cue.gainDb,
		);
		const fadeIn = Math.min(cue.fadeInMs ?? busPolicy.fadeMs, length / 2);
		const fadeOut = Math.min(cue.fadeOutMs ?? busPolicy.fadeMs, length / 2);
		return {
			cue,
			asset,
			bus,
			startMs,
			endMs,
			gainDb,
			loop,
			fadeInMs: fadeIn,
			fadeOutMs: fadeOut,
			duck: (cue.duck ?? true) && busPolicy.duck !== null,
		};
	});
	return {cues, warnings};
};

const f = (n: number) => Number(n.toFixed(4)).toString();

export type Slice = {
	placed: PlacedCue;
	// seconds into the asset where this slice starts
	offset: number;
	// seconds from scene start
	delay: number;
	length: number;
	fadeIn: boolean;
	fadeOut: boolean;
};

// Part of each cue that falls inside the scene (cues may span scenes; each
// scene stem continues the asset from the right offset, so music flows).
export const slicesForScene = (
	cues: PlacedCue[],
	bus: string,
	sceneStartMs: number,
	sceneEndMs: number,
): Slice[] =>
	cues
		.filter(
			(c) => c.bus === bus && c.startMs < sceneEndMs && c.endMs > sceneStartMs,
		)
		.flatMap((placed) => {
			const from = Math.max(placed.startMs, sceneStartMs);
			const to = Math.min(placed.endMs, sceneEndMs);
			let offset = (from - placed.startMs) / 1000;
			const duration = placed.asset.durationSeconds;
			let length = (to - from) / 1000;
			if (placed.loop) {
				offset %= duration;
			} else {
				if (offset >= duration) {
					return [];
				}

				length = Math.min(length, duration - offset);
			}

			return [
				{
					placed,
					offset,
					delay: (from - sceneStartMs) / 1000,
					length,
					fadeIn: from === placed.startMs,
					fadeOut: to === placed.endMs,
				},
			];
		});

export const buildStemArgs = ({
	slices,
	sceneSeconds,
	duck,
	voice,
	catalog,
	output,
}: {
	slices: Slice[];
	sceneSeconds: number;
	duck: BusPolicy['duck'];
	// scene voice file and its start inside the scene (seconds), or null
	voice: {file: string; at: number} | null;
	catalog: Catalog;
	output: string;
}): string[] => {
	const {stem} = catalog.policy.sound;
	const layout = stem.channels === 1 ? 'mono' : 'stereo';
	const fmt = `aformat=sample_fmts=fltp:sample_rates=${stem.sampleRate}:channel_layouts=${layout}`;
	const inputs: string[] = [];
	const parts: string[] = [];
	slices.forEach((s, k) => {
		inputs.push(
			...(s.placed.loop ? ['-stream_loop', '-1'] : []),
			'-i',
			s.placed.asset.path,
		);
		const chain = [
			fmt,
			// -stream_loop restarts timestamps at each loop point; renumber them
			// by sample count so trimming across a loop boundary is exact.
			'asetpts=N/SR/TB',
			`atrim=start=${f(s.offset)}:duration=${f(s.length)}`,
			'asetpts=PTS-STARTPTS',
			`volume=${f(s.placed.gainDb)}dB`,
		];
		if (s.fadeIn && s.placed.fadeInMs > 0) {
			chain.push(`afade=t=in:st=0:d=${f(s.placed.fadeInMs / 1000)}`);
		}

		if (s.fadeOut && s.placed.fadeOutMs > 0) {
			const d = s.placed.fadeOutMs / 1000;
			chain.push(`afade=t=out:st=${f(Math.max(0, s.length - d))}:d=${f(d)}`);
		}

		const delayMs = Math.round(s.delay * 1000);
		if (delayMs > 0) {
			chain.push(`adelay=${delayMs}:all=1`);
		}

		parts.push(`[${k}:a]${chain.join(',')}[s${k}]`);
	});
	const labels = slices.map((_, k) => `[s${k}]`).join('');
	const mixed =
		slices.length > 1
			? `${labels}amix=inputs=${slices.length}:normalize=0:duration=longest`
			: `${labels}anull`;
	parts.push(
		`${mixed},apad=whole_dur=${f(sceneSeconds)},atrim=duration=${f(sceneSeconds)}[bus]`,
	);
	if (duck && voice) {
		const v = slices.length;
		inputs.push('-i', voice.file);
		const delayMs = Math.round(voice.at * 1000);
		parts.push(
			// The sidechain must outlive the main input: if both ended at the same
			// instant the compressor could stop early, depending on scheduling
			// (seen as randomly short stems). Pad it 1 s longer, trim the output.
			`[${v}:a]${fmt}${delayMs > 0 ? `,adelay=${delayMs}:all=1` : ''},apad=whole_dur=${f(sceneSeconds + 1)}[sc]`,
			`[bus][sc]sidechaincompress=threshold=${duck.threshold}:ratio=${duck.ratio}:attack=${duck.attack}:release=${duck.release},atrim=duration=${f(sceneSeconds)}[out]`,
		);
	} else {
		parts.push('[bus]anull[out]');
	}

	return [
		'-hide_banner',
		'-loglevel',
		'error',
		'-nostdin',
		'-y',
		...inputs,
		'-filter_complex',
		parts.join(';'),
		'-map',
		'[out]',
		'-ar',
		String(stem.sampleRate),
		'-ac',
		String(stem.channels),
		'-c:a',
		stem.codec,
		output,
	];
};

export type SoundJson = {
	version: 1;
	engine: 'night-audio';
	release: string;
	narrationRelease: string;
	fps: number;
	durationFrames: number;
	buses: string[];
	stems: {
		scene: string;
		bus: string;
		file: string;
		fromFrame: number;
		durationFrames: number;
	}[];
	cues: {
		id: string;
		asset: string;
		source: string;
		bus: string;
		fromFrame: number;
		toFrame: number;
		gainDb: number;
		loop: boolean;
		ducked: boolean;
	}[];
};

export const mixEpisode = ({
	plan,
	assets,
	narration,
	narrationDir,
	catalog,
	tools,
}: {
	plan: SoundPlan;
	assets: Record<string, AssetFile>;
	narration: Narration;
	narrationDir: string;
	catalog: Catalog;
	tools: Tools;
}): {sound: SoundJson; soundPath: string; warnings: string[]} => {
	const {sound} = catalog.policy;
	const {cues, warnings} = placeCues(plan, assets, narration, catalog);
	const release = sha256(
		canonicalJson({
			narration: narration.release,
			cues: cues.map((c) => ({cue: c.cue, asset: c.asset.fingerprint})),
			sound,
		}),
	).slice(0, 16);
	const stems: SoundJson['stems'] = [];
	for (const scene of narration.scenes) {
		const span = sceneSpan(narration, scene);
		const sceneSeconds = (span.end - span.start) / 1000;
		for (const bus of Object.keys(sound.buses)) {
			const slices = slicesForScene(cues, bus, span.start, span.end);
			if (slices.length === 0) {
				continue;
			}

			const busPolicy = sound.buses[bus] as BusPolicy;
			const ducked = slices.some((s) => s.placed.duck);
			const file = `sound/${release}/${scene.id}-${bus}.${sound.stem.ext}`;
			const output = path.join(narrationDir, file);
			mkdirSync(path.dirname(output), {recursive: true});
			const args = buildStemArgs({
				slices,
				sceneSeconds,
				duck: ducked ? busPolicy.duck : null,
				voice: scene.voice
					? {
							file: path.join(narrationDir, scene.voice.file),
							at: scene.voice.from / narration.fps,
						}
					: null,
				catalog,
				output,
			});
			runTool(tools.ffmpeg, args, {capture: false});
			const measured = probeDuration(output, tools.ffprobe);
			if (
				Math.abs(measured - sceneSeconds) >
				catalog.policy.conform.durationTolerance
			) {
				throw new Error(
					`Stem ${file} is ${measured.toFixed(3)}s, scene is ${sceneSeconds.toFixed(3)}s. Filter graph: ${args[args.indexOf('-filter_complex') + 1]}`,
				);
			}

			stems.push({
				scene: scene.id,
				bus,
				file,
				fromFrame: scene.fromFrame,
				durationFrames: scene.durationFrames,
			});
		}
	}

	const toFrame = (ms: number) => Math.round((ms * narration.fps) / 1000);
	const soundJson: SoundJson = {
		version: 1,
		engine: 'night-audio',
		release,
		narrationRelease: narration.release,
		fps: narration.fps,
		durationFrames: narration.durationFrames,
		buses: Object.keys(sound.buses),
		stems,
		cues: cues.map((c) => ({
			id: c.cue.id,
			asset: c.asset.id,
			source: c.asset.source,
			bus: c.bus,
			fromFrame: toFrame(c.startMs),
			toFrame: toFrame(c.endMs),
			gainDb: Number(c.gainDb.toFixed(2)),
			loop: c.loop,
			ducked: c.duck,
		})),
	};
	const soundPath = path.join(narrationDir, 'sound.json');
	writeJsonAtomic(soundPath, soundJson);
	return {sound: soundJson, soundPath, warnings};
};
