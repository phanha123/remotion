import {mkdirSync, renameSync} from 'node:fs';
import path from 'node:path';
import type {AlignedLine} from './align';
import type {ConformPolicy} from './catalog';
import {runTool} from './tools';

// Builds one voice track per scene from aligned chunk audio. The cut plan is
// pure (unit-tested); ffmpeg only executes it. Ported from
// TaySonKhoiTruyen/prepare-narration.ts with every constant moved to policy.

export type SceneLine = {
	line: AlignedLine;
	speaker: string;
	source: string; // chunk audio path
	sourceDuration: number;
	// index of the line inside its chunk, to know which lines are contiguous
	chunkIndex: number;
	lineIndex: number;
};

export type Cut =
	| {kind: 'audio'; source: string; from: number; to: number; offset: number}
	| {kind: 'silence'; duration: number; offset: number};

export type ScenePlan = {
	cuts: Cut[];
	tempo: number;
	// seconds of output before tempo
	rawDuration: number;
	duration: number;
	// lineId -> cut index holding it
	lineCut: Record<string, number>;
};

const cutLength = (c: Cut) => (c.kind === 'audio' ? c.to - c.from : c.duration);

export const planScene = (
	lines: SceneLine[],
	policy: ConformPolicy,
	// Fit the scene into this many seconds by speeding up (<= maxStretch).
	targetSeconds: number | null,
): ScenePlan => {
	const cuts: Cut[] = [];
	const lineCut: Record<string, number> = {};
	lines.forEach((entry, i) => {
		const {line} = entry;
		const prev = i > 0 ? lines[i - 1] : null;
		const next = i + 1 < lines.length ? lines[i + 1] : null;
		const sameAsNext =
			next !== null &&
			next.source === entry.source &&
			next.chunkIndex === entry.chunkIndex &&
			next.lineIndex === entry.lineIndex + 1;
		const sameAsPrev =
			prev !== null &&
			prev.source === entry.source &&
			prev.chunkIndex === entry.chunkIndex &&
			prev.lineIndex === entry.lineIndex - 1;

		let to = Math.min(line.end + policy.tailPad, entry.sourceDuration);
		if (sameAsNext) {
			to = Math.min(to, Math.max(line.end, next.line.start - policy.nextGuard));
		}

		const last = cuts.at(-1);
		if (sameAsPrev && last?.kind === 'audio' && last.source === entry.source) {
			const gap = line.start - prev.line.end;
			if (gap <= policy.maxPause) {
				// natural pause kept: extend the running cut
				last.to = Math.max(last.to, to);
				lineCut[line.id] = cuts.length - 1;
				return;
			}

			// shorten an over-long pause to exactly maxPause, half kept on each
			// side so the silence is real room tone, not digital silence
			last.to = Math.min(
				prev.line.end + policy.maxPause / 2,
				entry.sourceDuration,
			);
			cuts.push({
				kind: 'audio',
				source: entry.source,
				from: Math.max(last.to, line.start - policy.maxPause / 2),
				to,
				offset: 0,
			});
			lineCut[line.id] = cuts.length - 1;
			return;
		}

		if (
			prev !== null &&
			prev.speaker !== entry.speaker &&
			policy.speakerGap > 0
		) {
			cuts.push({kind: 'silence', duration: policy.speakerGap, offset: 0});
		}

		cuts.push({
			kind: 'audio',
			source: entry.source,
			from: Math.max(0, line.start - policy.leadPad),
			to,
			offset: 0,
		});
		lineCut[line.id] = cuts.length - 1;
	});

	let offset = 0;
	for (const cut of cuts) {
		cut.offset = offset;
		offset += cutLength(cut);
	}

	let {tempo} = policy;
	if (targetSeconds !== null && offset / tempo > targetSeconds) {
		const needed = offset / targetSeconds;
		if (needed > policy.maxStretch) {
			throw new Error(
				`Scene needs ${needed.toFixed(3)}x speed-up to fit ${targetSeconds.toFixed(2)}s (max ${policy.maxStretch}x). Shorten the text or lengthen the scene; nothing was truncated.`,
			);
		}

		tempo = needed;
	}

	return {cuts, tempo, rawDuration: offset, duration: offset / tempo, lineCut};
};

// Source time (inside a chunk) -> scene voice time in seconds.
export const placeTime = (plan: ScenePlan, lineId: string, t: number) => {
	const cut = plan.cuts[plan.lineCut[lineId]];
	if (!cut || cut.kind !== 'audio') {
		throw new Error(`No audio cut for line ${lineId}`);
	}

	const inside = Math.min(Math.max(t, cut.from), cut.to) - cut.from;
	return (cut.offset + inside) / plan.tempo;
};

const fmt = (n: number) => Number(n.toFixed(4)).toString();

export const buildFfmpegArgs = (
	plan: ScenePlan,
	policy: ConformPolicy,
	output: string,
): string[] => {
	const sources = [
		...new Set(
			plan.cuts.flatMap((c) => (c.kind === 'audio' ? [c.source] : [])),
		),
	];
	const sr = policy.sampleRate;
	const parts: string[] = [];
	plan.cuts.forEach((cut, k) => {
		if (cut.kind === 'silence') {
			parts.push(
				`anullsrc=r=${sr}:cl=mono,atrim=duration=${fmt(cut.duration)}[c${k}]`,
			);
			return;
		}

		const length = cut.to - cut.from;
		const fadeOut = Math.min(policy.fadeOut, length / 2);
		parts.push(
			`[${sources.indexOf(cut.source)}:a]atrim=start=${fmt(cut.from)}:end=${fmt(cut.to)},asetpts=PTS-STARTPTS,` +
				`aformat=sample_rates=${sr}:channel_layouts=mono,` +
				`afade=t=in:d=${fmt(Math.min(policy.fadeIn, length / 2))},` +
				`afade=t=out:st=${fmt(Math.max(0, length - fadeOut))}:d=${fmt(fadeOut)}[c${k}]`,
		);
	});
	const labels = plan.cuts.map((_, k) => `[c${k}]`).join('');
	const joined =
		plan.cuts.length > 1
			? `${labels}concat=n=${plan.cuts.length}:v=0:a=1,`
			: labels;
	const tempo =
		Math.abs(plan.tempo - 1) > 1e-6 ? `atempo=${fmt(plan.tempo)},` : '';
	const tail = `${joined}${tempo}${policy.chain}[out]`;
	return [
		'-hide_banner',
		'-loglevel',
		'error',
		'-nostdin',
		'-y',
		...sources.flatMap((s) => ['-i', s]),
		'-filter_complex',
		[...parts, tail].join(';'),
		'-map',
		'[out]',
		'-map_metadata',
		'-1',
		'-ar',
		String(sr),
		'-ac',
		'1',
		'-c:a',
		'libmp3lame',
		'-b:a',
		policy.bitrate,
		output,
	];
};

export const probeDuration = (file: string, ffprobe: string): number => {
	const out = runTool(
		ffprobe,
		['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file],
		{capture: true},
	);
	const duration = Number(out.trim());
	if (!Number.isFinite(duration) || duration <= 0) {
		throw new Error(`ffprobe could not read a duration from ${file}`);
	}

	return duration;
};

export type Tools = {ffmpeg: string; ffprobe: string};

export const findTools = (ffmpeg: string | null): Tools => {
	const bin = ffmpeg ?? 'ffmpeg';
	const probe = ffmpeg
		? path.join(
				path.dirname(ffmpeg),
				path.basename(ffmpeg).replace(/ffmpeg/i, 'ffprobe'),
			)
		: 'ffprobe';
	try {
		runTool(bin, ['-version'], {capture: false});
		runTool(probe, ['-version'], {capture: false});
	} catch {
		throw new Error(
			'ffmpeg/ffprobe not found. Install FFmpeg or pass --ffmpeg <path to ffmpeg>.',
		);
	}

	return {ffmpeg: bin, ffprobe: probe};
};

// Render the scene voice track and verify its duration. Writes atomically.
export const renderScene = (
	plan: ScenePlan,
	policy: ConformPolicy,
	output: string,
	tools: Tools,
): number => {
	mkdirSync(path.dirname(output), {recursive: true});
	const temporary = output.replace(/(\.\w+)$/, `.tmp$1`);
	runTool(tools.ffmpeg, buildFfmpegArgs(plan, policy, temporary), {
		capture: false,
	});
	const measured = probeDuration(temporary, tools.ffprobe);
	if (Math.abs(measured - plan.duration) > policy.durationTolerance) {
		throw new Error(
			`Scene audio is ${measured.toFixed(3)}s but the cut plan expects ${plan.duration.toFixed(3)}s (tolerance ${policy.durationTolerance}s).`,
		);
	}

	renameSync(temporary, output);
	return measured;
};
