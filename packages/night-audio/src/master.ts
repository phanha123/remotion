import {mkdirSync, rmSync} from 'node:fs';
import path from 'node:path';
import type {Catalog} from './catalog';
import {probeDuration, type Tools} from './conform';
import {type Loudness, measureLoudness} from './loudness';
import type {SoundJson} from './mix';
import type {Narration} from './narration';
import {runTool} from './tools';

// Full-episode audio master: per scene, narration + stems are summed; scenes
// are concatenated; then two-pass EBU R128 loudness normalization (linear)
// with a true-peak safety limiter. Produces audio only (no video render).

export type MasterReport = {
	file: string;
	premaster: Loudness;
	master: Loudness;
	targetLufs: number;
	maxTruePeak: number;
	passed: boolean;
	durationSeconds: number;
};

const f = (n: number) => Number(n.toFixed(4)).toString();

export const masterEpisode = ({
	narration,
	sound,
	dir,
	catalog,
	tools,
	output,
}: {
	narration: Narration;
	sound: SoundJson | null;
	dir: string;
	catalog: Catalog;
	tools: Tools;
	output: string;
}): MasterReport => {
	const policy = catalog.policy.sound.master;
	const rate = policy.sampleRate;
	const fmt = `aformat=sample_fmts=fltp:sample_rates=${rate}:channel_layouts=stereo`;
	const work = path.join(path.dirname(output), `.master-${narration.release}`);
	mkdirSync(work, {recursive: true});
	try {
		const scenes = narration.scenes.map((scene, i) => {
			const seconds = scene.durationFrames / narration.fps;
			const inputs: string[] = [];
			const parts: string[] = [];
			let n = 0;
			if (scene.voice) {
				inputs.push('-i', path.join(dir, scene.voice.file));
				const delay = Math.round((scene.voice.from / narration.fps) * 1000);
				parts.push(
					`[${n}:a]${fmt}${delay > 0 ? `,adelay=${delay}:all=1` : ''}[i${n}]`,
				);
				n++;
			}

			for (const stem of sound?.stems.filter((s) => s.scene === scene.id) ??
				[]) {
				inputs.push('-i', path.join(dir, stem.file));
				parts.push(`[${n}:a]${fmt}[i${n}]`);
				n++;
			}

			const pad = `apad=whole_dur=${f(seconds)},atrim=duration=${f(seconds)}`;
			if (n === 0) {
				parts.push(
					`anullsrc=r=${rate}:cl=stereo,atrim=duration=${f(seconds)}[out]`,
				);
			} else {
				const labels = Array.from({length: n}, (_, k) => `[i${k}]`).join('');
				parts.push(
					`${labels}${n > 1 ? `amix=inputs=${n}:normalize=0:duration=longest,` : ''}${pad}[out]`,
				);
			}

			const file = path.join(work, `${String(i).padStart(4, '0')}.wav`);
			runTool(
				tools.ffmpeg,
				[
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
					String(rate),
					'-ac',
					'2',
					'-c:a',
					'pcm_f32le',
					file,
				],
				{capture: false},
			);
			return file;
		});

		const premaster = path.join(work, 'premaster.wav');
		runTool(
			tools.ffmpeg,
			[
				'-hide_banner',
				'-loglevel',
				'error',
				'-nostdin',
				'-y',
				...scenes.flatMap((s) => ['-i', s]),
				'-filter_complex',
				`${scenes.map((_, k) => `[${k}:a]`).join('')}concat=n=${scenes.length}:v=0:a=1[out]`,
				'-map',
				'[out]',
				'-c:a',
				'pcm_f32le',
				premaster,
			],
			{capture: false},
		);

		const first = measureLoudness(premaster, tools.ffmpeg);
		if (!Number.isFinite(first.integrated)) {
			throw new Error('The premaster is silent; nothing to master.');
		}

		// Aim the true peak 0.5 dB under the ceiling, and keep a limiter as a
		// safety net in case linear normalization cannot reach the target.
		const tp = policy.truePeak - 0.5;
		const limit = 10 ** ((policy.truePeak - 0.6) / 20);
		mkdirSync(path.dirname(output), {recursive: true});
		runTool(
			tools.ffmpeg,
			[
				'-hide_banner',
				'-loglevel',
				'error',
				'-nostdin',
				'-y',
				'-i',
				premaster,
				'-af',
				[
					`loudnorm=I=${policy.targetLufs}:TP=${tp}:LRA=${policy.lra}`,
					`measured_I=${first.integrated}:measured_TP=${first.truePeak}:measured_LRA=${first.lra}`,
					`measured_thresh=${first.threshold}:offset=${first.offset}:linear=true:print_format=none`,
				].join(':') +
					`,alimiter=limit=${f(limit)}:attack=5:release=50:level=disabled`,
				'-ar',
				String(rate),
				'-ac',
				'2',
				'-c:a',
				'pcm_s24le',
				output,
			],
			{capture: false},
		);

		const final = measureLoudness(output, tools.ffmpeg);
		return {
			file: output,
			premaster: first,
			master: final,
			targetLufs: policy.targetLufs,
			maxTruePeak: policy.truePeak,
			passed:
				Math.abs(final.integrated - policy.targetLufs) <= policy.tolerance &&
				final.truePeak <= policy.truePeak,
			durationSeconds: probeDuration(output, tools.ffprobe),
		};
	} finally {
		rmSync(work, {recursive: true, force: true});
	}
};
