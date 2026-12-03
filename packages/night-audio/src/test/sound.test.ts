import {describe, expect, test} from 'bun:test';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {createCache} from '../cache';
import {createCatalog, EMPTY_CONFIG} from '../catalog';
import {runCli} from '../cli';
import type {FetchLike} from '../client';
import {probeDuration} from '../conform';
import {measureLoudness} from '../loudness';
import {buildStemArgs, type PlacedCue, placeCues, slicesForScene} from '../mix';
import type {Narration} from '../narration';
import {elevenLabsRequest, estimateSound} from '../sound-assets';
import {parseSoundPlan} from '../sound-plan';
import {runTool} from '../tools';
import {
	catalog,
	FAKE_KEY,
	fakeElevenLabs,
	hasFfmpeg,
	refuseFetch,
	samplePlan,
	tempDir,
} from './helpers';

const parse = (input: unknown) => parseSoundPlan(input, catalog, null);

const soundPlan = (overrides: Record<string, unknown> = {}) => ({
	schema: 1,
	episode: 'test-episode',
	budgetCredits: 500,
	assets: {
		theme: {
			kind: 'music',
			source: 'procedural',
			recipe: 'low-drone',
			durationSeconds: 6,
		},
		rain: {
			kind: 'ambience',
			source: 'procedural',
			recipe: 'rain',
			durationSeconds: 4,
		},
		door: {
			kind: 'sfx',
			source: 'elevenlabs',
			prompt: 'old wooden door creaks open',
			durationSeconds: 1.5,
		},
	},
	cues: [
		{
			id: 'theme',
			asset: 'theme',
			at: {scene: 's1'},
			until: {scene: 's2', edge: 'end'},
			loop: true,
		},
		{id: 'rain', asset: 'rain', at: {scene: 's2'}},
		{
			id: 'door',
			asset: 'door',
			at: {line: 'l3', edge: 'start', offsetMs: -200},
		},
	],
	...overrides,
});

describe('sound plan', () => {
	test('validates sources, durations and anchors with every error at once', () => {
		let message = '';
		try {
			parse({
				schema: 1,
				episode: 'x',
				budgetCredits: 0,
				assets: {
					a: {
						kind: 'music',
						source: 'elevenlabs',
						prompt: 'p',
						durationSeconds: 900,
					},
					b: {
						kind: 'sfx',
						source: 'elevenlabs',
						prompt: 'p',
						durationSeconds: 45,
					},
					c: {
						kind: 'music',
						source: 'procedural',
						recipe: 'nope',
						durationSeconds: 5,
					},
					d: {kind: 'sfx', source: 'library'},
					e: {
						kind: 'music',
						source: 'elevenlabs',
						prompt: 'p',
						durationSeconds: 30,
						seed: 3,
					},
				},
				cues: [{asset: 'zz', at: {scene: 's', line: 'l'}}],
			});
		} catch (e) {
			message = (e as Error).message;
		}

		for (const part of [
			'assets.a.durationSeconds',
			'assets.b.durationSeconds',
			'assets.c.recipe',
			'assets.d.tags',
			'seed only applies',
			'not defined',
			'exactly one of scene or line',
		]) {
			expect(message).toContain(part);
		}
	});

	test('ElevenLabs requests always name the model (defaults are being removed)', () => {
		const plan = parse(
			soundPlan({
				assets: {
					door: {
						kind: 'sfx',
						source: 'elevenlabs',
						prompt: 'door',
						durationSeconds: 1.5,
						loop: false,
					},
					theme: {
						kind: 'music',
						source: 'elevenlabs',
						prompt: 'slow erhu over drums',
						durationSeconds: 45,
					},
					planned: {
						kind: 'music',
						source: 'elevenlabs',
						compositionPlan: {sections: []},
						seed: 7,
					},
				},
				cues: [],
			}),
		);
		const sfx = elevenLabsRequest(plan.assets.door, catalog);
		expect(sfx.path).toBe('/v1/sound-generation');
		expect(sfx.body).toEqual({
			text: 'door',
			model_id: 'eleven_text_to_sound_v3',
			prompt_influence: 0.3,
			loop: false,
			duration_seconds: 1.5,
		});
		const music = elevenLabsRequest(plan.assets.theme, catalog);
		expect(music.body).toEqual({
			model_id: 'music_v2_5',
			force_instrumental: true,
			prompt: 'slow erhu over drums',
			music_length_ms: 45000,
		});
		const planned = elevenLabsRequest(plan.assets.planned, catalog);
		expect(planned.body.seed).toBe(7);
		expect(planned.body.music_length_ms).toBeUndefined();
		expect(sfx.query.output_format).toBe('mp3_44100_192');
	});

	test('estimate: free sources cost 0, measured rates price ElevenLabs, a missing rate is unknown', () => {
		const plan = parse(soundPlan());
		const e = estimateSound(plan, catalog, createCache(tempDir()));
		expect(e.assets.find((a) => a.id === 'theme')?.credits).toBe(0);
		// measured Creator rate for SFX: 11.2 credits/second
		expect(e.assets.find((a) => a.id === 'door')?.credits).toBe(
			Math.ceil(11.2 * 1.5),
		);
		expect(e.withinBudget).toBe(true);
		const unpriced = createCatalog({
			...EMPTY_CONFIG,
			rates: {
				eleven_text_to_sound_v3: {creditsPerSecond: null, measured: false},
			},
		});
		const e2 = estimateSound(
			parseSoundPlan(soundPlan(), unpriced, null),
			unpriced,
			createCache(tempDir()),
		);
		expect(e2.credits).toBeNull();
		expect(e2.warnings.join()).toContain('--allow-unpriced');
	});
});

describe('cue placement', () => {
	const narration: Narration = {
		fps: 24,
		release: '0123456789abcdef',
		durationFrames: 240,
		scenes: [
			{
				id: 's1',
				fromFrame: 0,
				durationFrames: 120,
				captions: [],
				voice: {file: 'v/s1.mp3', from: 8, frames: 100},
				lines: [{id: 'l1', speaker: 'n', startMs: 400, endMs: 2000}],
			},
			{
				id: 's2',
				fromFrame: 120,
				durationFrames: 120,
				captions: [],
				voice: {file: 'v/s2.mp3', from: 8, frames: 100},
				lines: [{id: 'l3', speaker: 'n', startMs: 1000, endMs: 3000}],
			},
		],
	};
	const asset = (
		id: string,
		kind: 'music' | 'ambience' | 'sfx',
		durationSeconds: number,
		lufs = -20,
	) => ({
		id,
		kind,
		source: 'procedural' as const,
		fingerprint: id,
		path: `${id}.wav`,
		durationSeconds,
		lufs,
		truePeak: lufs + 12,
		loop: false,
		cached: true,
	});
	const assets = {
		theme: asset('theme', 'music', 6),
		rain: asset('rain', 'ambience', 4, -40),
		door: asset('door', 'sfx', 1.5),
	};

	test('anchors, default ends, loudness-normalized gain', () => {
		const {cues, warnings} = placeCues(
			parse(soundPlan()),
			assets,
			narration,
			catalog,
		);
		const by = Object.fromEntries(cues.map((c) => [c.cue.id, c]));
		expect([by.theme.startMs, by.theme.endMs]).toEqual([0, 10000]);
		expect([by.rain.startMs, by.rain.endMs]).toEqual([5000, 10000]);
		// line l3 starts 1000 ms into s2 (5000 ms), minus 200 ms offset
		expect([by.door.startMs, by.door.endMs]).toEqual([5800, 7300]);
		expect(by.theme.gainDb).toBe(-26 - -20);
		expect(by.rain.gainDb).toBe(-34 - -40);
		expect(by.door.duck).toBe(false);
		expect(by.theme.duck).toBe(true);
		// rain (4 s, not looping) under a 5 s cue
		expect(warnings.join()).toContain('rain');
	});

	test('a cue spanning scenes continues from the right offset; loops wrap', () => {
		const placed = {
			startMs: 0,
			endMs: 10000,
			loop: true,
			bus: 'music',
			asset: {durationSeconds: 6},
		} as unknown as PlacedCue;
		const [a] = slicesForScene([placed], 'music', 0, 5000);
		const [b] = slicesForScene([placed], 'music', 5000, 10000);
		expect([a.offset, a.length, a.fadeIn, a.fadeOut]).toEqual([
			0,
			5,
			true,
			false,
		]);
		expect([b.offset, b.length, b.fadeIn, b.fadeOut]).toEqual([
			5,
			5,
			false,
			true,
		]);
		const once = {...placed, loop: false} as PlacedCue;
		expect(slicesForScene([once], 'music', 5000, 10000)[0].length).toBe(1);
		expect(
			slicesForScene(
				[
					{
						...once,
						endMs: 10000,
						startMs: 0,
						asset: {durationSeconds: 4},
					} as PlacedCue,
				],
				'music',
				5000,
				10000,
			),
		).toEqual([]);
	});

	test('short SFX are limited by the bus peak ceiling (real door SFX: -45 LUFS, -26 dBTP)', () => {
		const door = {...assets.door, lufs: -45.15, truePeak: -26.23};
		const {cues} = placeCues(
			parse(soundPlan()),
			{...assets, door},
			narration,
			catalog,
		);
		const placed = cues.find((c) => c.cue.id === 'door')!;
		// LUFS alone would be +23.15 dB; the -6 dBTP ceiling caps it at +20.23 dB
		expect(placed.gainDb).toBeCloseTo(-6 - -26.23, 2);
	});

	test('unknown anchors explain the fix', () => {
		expect(() =>
			placeCues(
				parse(soundPlan({cues: [{asset: 'door', at: {line: 'nope'}}]})),
				assets,
				narration,
				catalog,
			),
		).toThrow(/rebuild narration/);
	});
});

const run = async (args: string[], fetchImpl: FetchLike = refuseFetch) => {
	const lines: string[] = [];
	const code = await runCli(args, {
		log: (l) => lines.push(l),
		fetchImpl,
		env: {ELEVENLABS_API_KEY: FAKE_KEY},
		envFile: null,
		baseUrl: null,
	});
	return {code, out: lines.join('\n')};
};

describe.skipIf(!hasFfmpeg)('procedural recipes', () => {
	test('every recipe in data/procedural.json renders, is audible and loop-safe', () => {
		const dir = tempDir();
		for (const [name, recipe] of Object.entries(catalog.procedural)) {
			const out = path.join(dir, `${name}.wav`);
			runTool(
				'ffmpeg',
				[
					'-hide_banner',
					'-loglevel',
					'error',
					'-nostdin',
					'-y',
					'-f',
					'lavfi',
					'-i',
					recipe.graph.replaceAll('{d}', '2'),
					'-t',
					'2',
					'-ar',
					'48000',
					'-ac',
					'2',
					out,
				],
				{capture: false},
			);
			const l = measureLoudness(out, 'ffmpeg');
			expect(Number.isFinite(l.integrated), name).toBe(true);
			expect(l.truePeak, name).toBeLessThan(0);
		}
	}, 60_000);
});

describe.skipIf(!hasFfmpeg)(
	'looping across the loop point (found in the live evaluation)',
	() => {
		test('a looped slice that crosses the asset end keeps its full length', () => {
			const dir = tempDir();
			const src = path.join(dir, 'loop.wav');
			runTool(
				'ffmpeg',
				[
					'-hide_banner',
					'-loglevel',
					'error',
					'-f',
					'lavfi',
					'-i',
					'anoisesrc=d=3:c=pink:r=48000:a=0.2',
					'-ac',
					'2',
					'-y',
					src,
				],
				{capture: false},
			);
			const placed = {
				startMs: 0,
				endMs: 20000,
				loop: true,
				bus: 'air',
				gainDb: 0,
				fadeInMs: 0,
				fadeOutMs: 0,
				duck: false,
				asset: {durationSeconds: 3, path: src},
			} as unknown as PlacedCue;
			// scene 7.5 s .. 13 s: starts 1.5 s into the 3rd loop and crosses two loop points
			const slices = slicesForScene([placed], 'air', 7500, 13000);
			const voice = path.join(dir, 'voice.mp3');
			runTool(
				'ffmpeg',
				[
					'-hide_banner',
					'-loglevel',
					'error',
					'-f',
					'lavfi',
					'-i',
					'sine=frequency=200:duration=4',
					'-y',
					voice,
				],
				{capture: false},
			);
			for (const duck of [null, catalog.policy.sound.buses.air.duck]) {
				const stem = path.join(dir, `stem-${duck ? 'ducked' : 'plain'}.wav`);
				runTool(
					'ffmpeg',
					buildStemArgs({
						slices,
						sceneSeconds: 5.5,
						duck,
						voice: {file: voice, at: 0.333},
						catalog,
						output: stem,
					}),
					{capture: false},
				);
				expect(
					Math.abs(probeDuration(stem, 'ffprobe') - 5.5),
					String(duck),
				).toBeLessThan(0.05);
			}

			const out = path.join(dir, 'stem-ducked.wav');
			// and it is not silent at the end (the loop really continued)
			const tail = path.join(dir, 'tail.wav');
			runTool(
				'ffmpeg',
				[
					'-hide_banner',
					'-loglevel',
					'error',
					'-i',
					out,
					'-ss',
					'4.5',
					'-y',
					tail,
				],
				{capture: false},
			);
			expect(Number.isFinite(measureLoudness(tail, 'ffmpeg').integrated)).toBe(
				true,
			);
		});
	},
);

describe.skipIf(!hasFfmpeg)(
	'end to end: narration -> sound assets -> mix -> master',
	() => {
		test('hybrid assets, gating, cache reuse across episodes, ducking and an R128 master', async () => {
			const dir = tempDir();
			const cacheArgs = ['--cache', dir];
			// 1. narration (fake TTS)
			const audioPlan = path.join(dir, 'audio-plan.json');
			writeFileSync(audioPlan, JSON.stringify(samplePlan()));
			const tts = fakeElevenLabs({transcripts: null, creditsPerChar: 0.44});
			const sample = await run(
				['sample', audioPlan, ...cacheArgs, '--confirm-spend', '--json'],
				tts.impl,
			);
			const voices = (
				JSON.parse(sample.out).samples as {key: string}[]
			).flatMap((s) => ['--voice', s.key]);
			await run(['approve', audioPlan, ...cacheArgs, ...voices]);
			await run(
				['generate', audioPlan, ...cacheArgs, '--confirm-spend'],
				tts.impl,
			);
			const pub = path.join(dir, 'public');
			const build = await run([
				'build',
				audioPlan,
				...cacheArgs,
				'--out',
				pub,
				'--json',
			]);
			const narrationPath = JSON.parse(build.out).narrationPath as string;

			// 2. a file asset imported into the library, reused by tag
			const gong = path.join(dir, 'gong.wav');
			runTool(
				'ffmpeg',
				[
					'-hide_banner',
					'-loglevel',
					'error',
					'-f',
					'lavfi',
					'-i',
					'sine=frequency=330:duration=2',
					'-af',
					'afade=t=out:st=0.5:d=1.5',
					'-ac',
					'2',
					'-ar',
					'48000',
					'-y',
					gong,
				],
				{capture: false},
			);
			const added = await run([
				'library',
				'add',
				gong,
				...cacheArgs,
				'--kind',
				'sfx',
				'--tags',
				'gong',
				'--tags',
				'temple',
				'--license',
				'own recording',
			]);
			expect(added.out).toContain('added to library');
			expect(
				(
					await run([
						'library',
						'add',
						gong,
						...cacheArgs,
						'--kind',
						'sfx',
						'--tags',
						'gong',
					])
				).out,
			).toContain('already in');

			const plan = soundPlan({
				assets: {
					...soundPlan().assets,
					gong: {kind: 'sfx', source: 'library', tags: ['gong']},
					score: {
						kind: 'music',
						source: 'elevenlabs',
						prompt: 'slow strings and taiko',
						durationSeconds: 4,
					},
				},
				cues: [
					...soundPlan().cues,
					{id: 'gong', asset: 'gong', at: {scene: 's1'}, gainDb: -3},
				],
			});
			const soundFile = path.join(dir, 'sound-plan.json');
			writeFileSync(soundFile, JSON.stringify(plan));

			// 3. paid asset missing -> mix refuses; generate is gated twice
			const server = fakeElevenLabs({transcripts: null, creditsPerChar: 0.44});
			const posts = () => server.calls.filter((c) => c.method === 'POST');
			await expect(
				run(
					['mix', soundFile, ...cacheArgs, '--narration', narrationPath],
					server.impl,
				),
			).rejects.toThrow(/sound-generate --confirm-spend/);
			await expect(
				run(['sound-generate', soundFile, ...cacheArgs], server.impl),
			).rejects.toThrow(/--confirm-spend/);
			expect(server.calls.length).toBe(0);
			// measured Creator rates: SFX 11.2 cr/s, Music 13.75 cr/s
			const estimate = JSON.parse(
				(await run(['sound-estimate', soundFile, ...cacheArgs, '--json'])).out,
			);
			expect(estimate.credits).toBe(
				Math.ceil(11.2 * 1.5) + Math.ceil(13.75 * 4),
			);
			const gen = await run(
				[
					'sound-generate',
					soundFile,
					...cacheArgs,
					'--confirm-spend',
					'--json',
				],
				server.impl,
			);
			expect(
				posts()
					.map((c) => new URL(c.url).pathname)
					.sort(),
			).toEqual(['/v1/music', '/v1/sound-generation']);
			// SFX cost from its header (15); Music has no header, so its real
			// cost (40) comes from the subscription counter delta.
			expect(JSON.parse(gen.out).spent).toBe(55);
			const musicEntry = readFileSync(path.join(dir, 'ledger.jsonl'), 'utf8')
				.trim()
				.split('\n')
				.map(
					(l) =>
						JSON.parse(l) as {
							kind: string;
							actualCredits: number | null;
							cached: boolean;
						},
				)
				.find((l) => l.kind === 'music' && !l.cached);
			expect(musicEntry?.actualCredits).toBe(40);

			// 4. another episode with the same assets: everything is reused
			const other = path.join(dir, 'other-plan.json');
			writeFileSync(
				other,
				JSON.stringify({...plan, episode: 'another-episode'}),
			);
			const est = await run(['sound-estimate', other, ...cacheArgs, '--json']);
			expect(JSON.parse(est.out).credits).toBe(0);
			expect(
				(JSON.parse(est.out).assets as {cached: boolean}[]).every(
					(a) => a.cached,
				),
			).toBe(true);
			await run(
				['sound-generate', other, ...cacheArgs, '--confirm-spend', '--json'],
				server.impl,
			);
			expect(posts().length).toBe(2);

			// 5. mix: stems + backward-compatible sound.json
			const mix = await run([
				'mix',
				soundFile,
				...cacheArgs,
				'--narration',
				narrationPath,
				'--json',
			]);
			const {sound, soundPath} = JSON.parse(mix.out);
			expect(sound.version).toBe(1);
			expect(soundPath).toBe(path.join(pub, 'sound.json'));
			expect(
				sound.stems
					.map((s: {scene: string; bus: string}) => `${s.scene}-${s.bus}`)
					.sort(),
			).toEqual(['s1-fx', 's1-music', 's2-air', 's2-fx', 's2-music']);
			for (const stem of sound.stems as {file: string}[]) {
				expect(existsSync(path.join(pub, stem.file))).toBe(true);
			}

			// 6. ducking works: the same music without ducking is louder
			const musicStem = (
				sound.stems as {scene: string; bus: string; file: string}[]
			).find((s) => s.scene === 's1' && s.bus === 'music')!;
			const ducked = measureLoudness(
				path.join(pub, musicStem.file),
				'ffmpeg',
			).integrated;
			const undPlan = path.join(dir, 'unducked.json');
			writeFileSync(
				undPlan,
				JSON.stringify({
					...plan,
					cues: plan.cues.map((c) => ({...c, duck: false})),
				}),
			);
			const und = JSON.parse(
				(
					await run([
						'mix',
						undPlan,
						...cacheArgs,
						'--narration',
						narrationPath,
						'--json',
					])
				).out,
			).sound;
			const undStem = (
				und.stems as {scene: string; bus: string; file: string}[]
			).find((s) => s.scene === 's1' && s.bus === 'music')!;
			const plain = measureLoudness(
				path.join(pub, undStem.file),
				'ffmpeg',
			).integrated;
			expect(plain - ducked).toBeGreaterThan(1);
			// restore the ducked mix as the current sound.json
			await run(['mix', soundFile, ...cacheArgs, '--narration', narrationPath]);

			// 7. master: EBU R128, verified by the skill's own checker
			const master = await run([
				'master',
				...cacheArgs,
				'--narration',
				narrationPath,
				'--json',
			]);
			const report = JSON.parse(master.out);
			expect(master.code).toBe(0);
			expect(report.passed).toBe(true);
			expect(Math.abs(report.master.integrated - -14)).toBeLessThanOrEqual(1);
			expect(report.master.truePeak).toBeLessThanOrEqual(-1);
			const checker = path.resolve(
				import.meta.dir,
				'../../../../.agents/skills/create-night-story-video/scripts/check-loudness.mjs',
			);
			runTool('bun', ['--no-env-file', checker, report.file], {capture: true});

			// nothing secret on disk
			for (const f of [soundPath, path.join(dir, 'ledger.jsonl')]) {
				expect(readFileSync(f, 'utf8')).not.toContain(FAKE_KEY);
			}
		}, 180_000);
	},
);
