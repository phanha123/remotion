import {describe, expect, test} from 'bun:test';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {runCli} from '../cli';
import type {FetchLike} from '../client';
import {runTool} from '../tools';
import {
	FAKE_KEY,
	fakeElevenLabs,
	hasFfmpeg,
	multilingualPlan,
	samplePlan,
	refuseFetch,
	tempDir,
} from './helpers';

const run = async (
	args: string[],
	fetchImpl: FetchLike = refuseFetch,
	env: Record<string, string | undefined> = {ELEVENLABS_API_KEY: FAKE_KEY},
) => {
	const lines: string[] = [];
	const code = await runCli(args, {
		log: (line) => lines.push(line),
		fetchImpl,
		env,
		envFile: null,
		baseUrl: null,
	});
	return {code, out: lines.join('\n')};
};

const planFile = (data: unknown) => {
	const dir = tempDir();
	const file = path.join(dir, 'audio-plan.json');
	writeFileSync(file, JSON.stringify(data));
	return {dir, file};
};

describe('cli: free commands', () => {
	test('estimate prints a free report and exits 0 within budget', async () => {
		const {dir, file} = planFile(samplePlan());
		const {code, out} = await run(['estimate', file, '--cache', dir]);
		expect(code).toBe(0);
		expect(out).toContain('3 requests (0 cached)');
		expect(out).toContain('Nothing was sent');
	});

	test('estimate exits 2 when over budget, with JSON output', async () => {
		const {dir, file} = planFile(samplePlan({budgetCredits: 1}));
		const {code, out} = await run(['estimate', file, '--cache', dir, '--json']);
		expect(code).toBe(2);
		expect(JSON.parse(out).withinBudget).toBe(false);
	});

	test('detect and resolve a multilingual plan', async () => {
		const {dir, file} = planFile(multilingualPlan());
		const detect = await run(['detect', file, '--cache', dir, '--json']);
		const langs = Object.fromEntries(
			(JSON.parse(detect.out) as {id: string; language: string}[]).map((d) => [
				d.id,
				d.language,
			]),
		);
		expect(langs).toEqual({
			vi1: 'vi',
			vi2: 'vi',
			hero1: 'vi',
			en1: 'en',
			ja1: 'ja',
			zh1: 'zh',
			ko1: 'ko',
		});
		const resolve = await run(['resolve', file, '--cache', dir, '--json']);
		const byId = Object.fromEntries(
			(
				JSON.parse(resolve.out) as {
					id: string;
					voiceId: string;
					model: string;
				}[]
			).map((r) => [r.id, r]),
		);
		expect(byId.ja1.voiceId).toBe('v-ja');
		expect(byId.ko1.model).toBe('eleven_v4');
	});

	test('project config can override policy without code changes', async () => {
		const {dir, file} = planFile(multilingualPlan());
		writeFileSync(
			path.join(dir, 'night-audio.config.json'),
			JSON.stringify({
				policy: {
					stages: {final: {default: ['eleven_flash_v2_5'], byLanguage: {}}},
				},
			}),
		);
		const resolve = await run(['resolve', file, '--cache', dir, '--json']);
		const models = new Set(
			(JSON.parse(resolve.out) as {model: string}[]).map((r) => r.model),
		);
		expect([...models]).toEqual(['eleven_flash_v2_5']);
	});

	test('ledger, models, approvals and help', async () => {
		const dir = tempDir();
		expect((await run(['ledger', '--cache', dir])).out).toContain('0 paid');
		expect((await run(['models', '--cache', dir])).out).toContain('eleven_v4');
		expect((await run(['approvals', '--cache', dir])).out).toContain(
			'No approvals',
		);
		expect((await run([])).out).toContain(
			'Paid (refused unless --confirm-spend',
		);
		await expect(run(['nope'])).rejects.toThrow(/Unknown command/);
	});

	test('lexicon builds a PLS file', async () => {
		const dir = tempDir();
		const src = path.join(dir, 'names.json');
		writeFileSync(
			src,
			JSON.stringify({
				name: 'names',
				language: 'vi',
				rules: [
					{grapheme: 'TP.HCM', alias: 'Thành phố Hồ Chí Minh'},
					{grapheme: 'Quy Nhơn', phoneme: 'kwi ɲəːn'},
				],
			}),
		);
		const out = path.join(dir, 'names.pls');
		const {code} = await run(['lexicon', src, '--out', out]);
		expect(code).toBe(0);
		const pls = readFileSync(out, 'utf8');
		expect(pls).toContain('xml:lang="vi"');
		expect(pls).toContain('<phoneme>kwi ɲəːn</phoneme>');
		expect(pls).toContain('<alias>Thành phố Hồ Chí Minh</alias>');
	});
});

describe('cli: paid commands are gated', () => {
	test('sample/generate without --confirm-spend send nothing', async () => {
		const {dir, file} = planFile(multilingualPlan());
		const server = fakeElevenLabs({transcripts: null, creditsPerChar: 0.44});
		await expect(
			run(['sample', file, '--cache', dir], server.impl),
		).rejects.toThrow(/--confirm-spend/);
		await expect(
			run(['generate', file, '--cache', dir], server.impl),
		).rejects.toThrow(/--confirm-spend/);
		expect(server.calls.length).toBe(0);
	});

	test('missing key gives a safe message', async () => {
		const {dir, file} = planFile(multilingualPlan());
		await expect(
			run(['sample', file, '--cache', dir, '--confirm-spend'], refuseFetch, {}),
		).rejects.toThrow(/repository-root \.env/);
	});

	test('generate refuses unapproved voices before sending anything', async () => {
		const {dir, file} = planFile(multilingualPlan());
		const server = fakeElevenLabs({transcripts: null, creditsPerChar: 0.44});
		await expect(
			run(['generate', file, '--cache', dir, '--confirm-spend'], server.impl),
		).rejects.toThrow(/Voices not approved/);
		expect(server.calls.length).toBe(0);
	});

	test.skipIf(!hasFfmpeg)(
		'sample -> approve -> generate -> build -> qa, then everything is cached',
		async () => {
			const {dir, file} = planFile(multilingualPlan());
			const server = fakeElevenLabs({transcripts: null, creditsPerChar: 0.44});
			const sample = await run(
				['sample', file, '--cache', dir, '--confirm-spend', '--json'],
				server.impl,
			);
			const samples = JSON.parse(sample.out).samples as {key: string}[];
			// narrator in 5 languages + hero
			expect(samples.length).toBe(6);
			await run([
				'approve',
				file,
				'--cache',
				dir,
				...samples.flatMap((s) => ['--voice', s.key]),
			]);

			const generate = await run(
				['generate', file, '--cache', dir, '--confirm-spend', '--json'],
				server.impl,
			);
			expect(JSON.parse(generate.out).chunks).toBeGreaterThan(0);
			const calls = server.calls.length;

			// second run: all cache hits, zero requests, zero credits
			const again = await run(
				['generate', file, '--cache', dir, '--confirm-spend', '--json'],
				server.impl,
			);
			expect(JSON.parse(again.out).generated).toBe(0);
			expect(server.calls.length).toBe(calls);
			const estimate = await run(['estimate', file, '--cache', dir, '--json']);
			expect(JSON.parse(estimate.out).estimatedCredits).toBe(0);

			const out = path.join(dir, 'public');
			const build = await run([
				'build',
				file,
				'--cache',
				dir,
				'--out',
				out,
				'--json',
			]);
			const narrationPath = JSON.parse(build.out).narrationPath as string;
			expect(existsSync(narrationPath)).toBe(true);
			const qa = await run(['qa', file, '--cache', dir, '--json']);
			expect(JSON.parse(qa.out).issues).toEqual([]);

			const ledger = await run(['ledger', '--cache', dir, '--json']);
			expect(JSON.parse(ledger.out).paidRequests).toBe(calls);
			for (const f of [narrationPath, path.join(dir, 'ledger.jsonl')]) {
				expect(readFileSync(f, 'utf8')).not.toContain(FAKE_KEY);
			}
		},
		60_000,
	);

	test.skipIf(!hasFfmpeg)(
		'qa --stt: unknown STT price is refused, then misread/repeat are reported',
		async () => {
			const {dir, file} = planFile(
				multilingualPlan({
					lines: [
						{id: 'vi1', scene: 'mo', text: 'Gió rừng lùa qua khe vách nứa.'},
					],
				}),
			);
			// Simulate a tier/project without an STT rate: the project config clears it.
			writeFileSync(
				path.join(dir, 'night-audio.config.json'),
				JSON.stringify({
					rates: {scribe_v3: {creditsPerSecond: null, measured: false}},
				}),
			);
			const server = fakeElevenLabs({
				creditsPerChar: 0.44,
				transcripts: () => ({
					language_code: 'vie',
					language_probability: 0.98,
					text: 'Gió rừng rừng lùa qua khe vạch nứa',
					words: [
						'Gió',
						'rừng',
						'rừng',
						'lùa',
						'qua',
						'khe',
						'vạch',
						'nứa',
					].flatMap((w, i) => [
						{
							text: w,
							type: 'word',
							start: 0.2 + i * 0.3,
							end: 0.4 + i * 0.3,
							logprob: -0.1,
						},
						{
							text: ' ',
							type: 'spacing',
							start: 0.4 + i * 0.3,
							end: 0.5 + i * 0.3,
							logprob: 0,
						},
					]),
				}),
			});
			const sample = await run(
				['sample', file, '--cache', dir, '--confirm-spend', '--json'],
				server.impl,
			);
			const [{key}] = JSON.parse(sample.out).samples as {key: string}[];
			await run(['approve', file, '--cache', dir, '--voice', key]);
			await run(
				['generate', file, '--cache', dir, '--confirm-spend'],
				server.impl,
			);

			await expect(
				run(
					['qa', file, '--cache', dir, '--stt', '--confirm-spend'],
					server.impl,
				),
			).rejects.toThrow(/price is unknown/);
			expect(server.calls.some((c) => c.url.includes('speech-to-text'))).toBe(
				false,
			);

			const qa = await run(
				[
					'qa',
					file,
					'--cache',
					dir,
					'--stt',
					'--confirm-spend',
					'--allow-unpriced',
					'--json',
				],
				server.impl,
			);
			expect(qa.code).toBe(3);
			const kinds = (JSON.parse(qa.out).issues as {kind: string}[]).map(
				(i) => i.kind,
			);
			expect(kinds).toEqual(['repeat', 'misread']);
			const sttCalls = server.calls.filter((c) =>
				c.url.includes('speech-to-text'),
			).length;

			// the transcript is cached: a second QA run sends nothing
			await run(
				[
					'qa',
					file,
					'--cache',
					dir,
					'--stt',
					'--confirm-spend',
					'--allow-unpriced',
				],
				server.impl,
			);
			expect(
				server.calls.filter((c) => c.url.includes('speech-to-text')).length,
			).toBe(sttCalls);
		},
		60_000,
	);

	test.skipIf(!hasFfmpeg)(
		'built narration.json passes the skill caption checker',
		async () => {
			const {dir, file} = planFile(samplePlan());
			const server = fakeElevenLabs({transcripts: null, creditsPerChar: 0.44});
			const sample = await run(
				['sample', file, '--cache', dir, '--confirm-spend', '--json'],
				server.impl,
			);
			const keys = (JSON.parse(sample.out).samples as {key: string}[]).flatMap(
				(s) => ['--voice', s.key],
			);
			await run(['approve', file, '--cache', dir, ...keys]);
			await run(
				['generate', file, '--cache', dir, '--confirm-spend'],
				server.impl,
			);
			const build = await run([
				'build',
				file,
				'--cache',
				dir,
				'--out',
				path.join(dir, 'pub'),
				'--json',
			]);
			const checker = path.resolve(
				import.meta.dir,
				'../../../../.agents/skills/create-night-story-video/scripts/check-captions.mjs',
			);
			// throws on a non-zero exit; runs without secrets and without network
			runTool(
				'bun',
				['--no-env-file', checker, JSON.parse(build.out).narrationPath],
				{
					capture: true,
				},
			);
		},
		60_000,
	);
});

describe('cli: from-story defaults from .env', () => {
	const story = `export const story = {
	title: {frames: 48, captions: []},
	yard: {frames: 120, captions: [{text: 'Mưa đã tạnh.'}]},
};
`;

	test('uses ELEVENLABS_VOICE_ID / _MODEL_ID and never loads the key', async () => {
		const dir = tempDir();
		const storyFile = path.join(dir, 'story.ts');
		writeFileSync(storyFile, story);
		const envFile = path.join(dir, '.env');
		writeFileSync(
			envFile,
			`ELEVENLABS_API_KEY=${FAKE_KEY}\nELEVENLABS_VOICE_ID= v-from-env\nELEVENLABS_MODEL_ID=eleven_v4\n`,
		);
		const env: Record<string, string | undefined> = {};
		const lines: string[] = [];
		const code = await runCli(
			['from-story', storyFile, '--episode', 'env-demo', '--cache', dir],
			{
				log: (l) => lines.push(l),
				fetchImpl: refuseFetch,
				env,
				envFile,
				baseUrl: null,
			},
		);
		expect(code).toBe(0);
		const plan = JSON.parse(
			readFileSync(path.join(dir, 'audio-plan.json'), 'utf8'),
		);
		expect(plan.speakers.narrator.voiceId).toBe('v-from-env');
		expect(plan.speakers.narrator.model).toBe('eleven_v4');
		expect(env.ELEVENLABS_API_KEY).toBeUndefined();
		expect(lines.join('\n')).not.toContain(FAKE_KEY);
	});

	test('--voice still overrides .env, and no voice at all is a clear error', async () => {
		const dir = tempDir();
		const storyFile = path.join(dir, 'story.ts');
		writeFileSync(storyFile, story);
		const {code} = await run([
			'from-story',
			storyFile,
			'--voice',
			'v-flag',
			'--episode',
			'flag-demo',
			'--cache',
			dir,
		]);
		expect(code).toBe(0);
		const plan = JSON.parse(
			readFileSync(path.join(dir, 'audio-plan.json'), 'utf8'),
		);
		expect(plan.speakers.narrator.voiceId).toBe('v-flag');

		await expect(
			run(['from-story', storyFile, '--cache', dir], refuseFetch, {}),
		).rejects.toThrow('ELEVENLABS_VOICE_ID');
	});
});
