import {describe, expect, test} from 'bun:test';
import {readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
// The real episode kit used by new illustrated episodes: this test proves the
// engine's narration.json passes that kit's own validator, so it must import
// the kit itself rather than a copy.
// eslint-disable-next-line no-restricted-imports
import {
	createScript,
	createTimeline,
	narratedPacing,
} from '../../../example/src/lib/illustrated-story/episode';
// eslint-disable-next-line no-restricted-imports
import {
	mouthAt,
	talk,
	talkSynced,
} from '../../../example/src/lib/illustrated-story/motion';
import {alignChunk} from '../align';
import {runCli} from '../cli';
import type {FetchLike} from '../client';
import type {Narration} from '../narration';
import {parseAudioPlan} from '../plan';
import {storyToPlan} from '../story';
import {buildTtsChunks} from '../tts-request';
import {
	catalog,
	FAKE_KEY,
	fakeAlignment,
	fakeElevenLabs,
	hasFfmpeg,
	refuseFetch,
	tempDir,
} from './helpers';

const parse = (input: unknown) => parseAudioPlan(input, catalog, null);

const dialoguePlan = (overrides: Record<string, unknown> = {}) => ({
	schema: 2,
	episode: 'dialogue-demo',
	budgetCredits: 2000,
	language: 'vi',
	narrator: 'narrator',
	speakers: {
		narrator: {voiceId: 'v-narrator'},
		nhac: {voiceId: 'v-nhac'},
		phong: {voiceId: 'v-phong'},
	},
	scenes: [
		{id: 'title', frames: 48},
		{id: 'yard', mode: 'dialogue', tailFrames: 20},
		{id: 'end', frames: 36},
	],
	lines: [
		{id: 'y1', scene: 'yard', text: 'Mưa đã tạnh.'},
		{
			id: 'y2',
			scene: 'yard',
			speaker: 'nhac',
			text: 'Máy xong, giấy có. Đợi gì nữa?',
			emotion: 'excited',
		},
		{
			id: 'y3',
			scene: 'yard',
			speaker: 'phong',
			text: 'Anh Hai. Đây là cái gì?',
			emotion: 'calm',
		},
		{id: 'y4', scene: 'yard', speaker: 'nhac', text: 'Thì hịch chứ gì!'},
	],
	...overrides,
});

describe('Text to Dialogue requests', () => {
	test('one request per dialogue scene, voices in turn order, documented model', () => {
		const chunks = buildTtsChunks(parse(dialoguePlan()), catalog);
		expect(chunks.length).toBe(1);
		const [c] = chunks;
		expect(c.mode).toBe('dialogue');
		expect(c.cacheKind).toBe('dialogue');
		expect(c.path).toBe('/v1/text-to-dialogue/with-timestamps');
		expect(c.model).toBe('eleven_v4');
		expect(c.body.inputs).toEqual([
			{text: 'Mưa đã tạnh.', voice_id: 'v-narrator'},
			{text: '[excited] Máy xong, giấy có. Đợi gì nữa?', voice_id: 'v-nhac'},
			{text: '[calmly] Anh Hai. Đây là cái gì?', voice_id: 'v-phong'},
			{text: 'Thì hịch chứ gì!', voice_id: 'v-nhac'},
		]);
		expect(c.body.text).toBeUndefined();
		expect(c.voiceIds).toEqual(['v-narrator', 'v-nhac', 'v-phong']);
		expect(c.alignText.split('\n').length).toBe(4);
	});

	test('aligns the real API format: inputs joined with no separator (live 2026-12-02)', () => {
		const plan = parse(
			dialoguePlan({
				scenes: [{id: 'yard', mode: 'dialogue'}],
				lines: [
					{id: 's1', scene: 'yard', text: 'Hồ Nhạc hất hàm.'},
					{
						id: 's2',
						scene: 'yard',
						speaker: 'nhac',
						text: 'Thì hịch chứ gì! Ngắn, gọn, dễ hiểu.',
						emotion: 'excited',
					},
					{
						id: 's3',
						scene: 'yard',
						speaker: 'phong',
						text: 'In cái này, quan phủ sẽ mừng lắm.',
						emotion: 'sarcastic',
					},
					{
						id: 's4',
						scene: 'yard',
						speaker: 'nhac',
						text: 'Chứ em muốn viết gì?',
					},
				],
			}),
		);
		const [chunk] = buildTtsChunks(plan, catalog);
		// exactly what ElevenLabs returned in alignment.characters
		const real =
			'Hồ Nhạc hất hàm.[excited] Thì hịch chứ gì! Ngắn, gọn, dễ hiểu.[sarcastic] In cái này, quan phủ sẽ mừng lắm.Chứ em muốn viết gì?';
		const lines = alignChunk(chunk, fakeAlignment(real));
		expect(lines.map((l) => l.coverage)).toEqual([1, 1, 1, 1]);
		for (let i = 1; i < lines.length; i++) {
			expect(lines[i].start).toBeGreaterThanOrEqual(lines[i - 1].end);
		}

		expect(lines[1].units[0].text).toBe('Thì');
	});

	test('the same lines in tts mode stay separate per speaker', () => {
		const plan = dialoguePlan({scenes: [{id: 'yard', mode: 'tts'}]});
		const chunks = buildTtsChunks(parse(plan), catalog);
		expect(chunks.map((c) => c.speaker)).toEqual([
			'narrator',
			'nhac',
			'phong',
			'nhac',
		]);
		expect(chunks.every((c) => c.mode === 'tts')).toBe(true);
	});

	test('more than 10 voices splits the scene (API limit)', () => {
		const speakers = Object.fromEntries(
			Array.from({length: 12}, (_, i) => [`s${i}`, {voiceId: `v${i}`}]),
		);
		const plan = dialoguePlan({
			speakers: {narrator: {voiceId: 'v-n'}, ...speakers},
			scenes: [{id: 'yard', mode: 'dialogue'}],
			lines: Array.from({length: 12}, (_, i) => ({
				id: `l${i}`,
				scene: 'yard',
				speaker: `s${i}`,
				text: 'Xin chào.',
			})),
		});
		const chunks = buildTtsChunks(parse(plan), catalog);
		expect(chunks.length).toBe(2);
		expect(chunks[0].voiceIds.length).toBe(10);
	});

	test('a model without Text to Dialogue is refused for dialogue scenes', () => {
		const plan = dialoguePlan({
			speakers: {
				narrator: {voiceId: 'v', model: 'eleven_flash_v2_5'},
				nhac: {voiceId: 'n'},
				phong: {voiceId: 'p'},
			},
		});
		expect(() => buildTtsChunks(parse(plan), catalog)).toThrow(
			/not documented for Text to Dialogue/,
		);
	});

	test('scene list validation', () => {
		expect(() =>
			parse(dialoguePlan({scenes: [{id: 'title'}, {id: 'yard'}]})),
		).toThrow(/silent card/);
		expect(() =>
			parse(dialoguePlan({scenes: [{id: 'title', frames: 10}]})),
		).toThrow(/not listed in scenes/);
	});
});

describe('lip-sync helpers in lib/illustrated-story/motion.ts', () => {
	test('mouthAt interpolates; talkSynced falls back to talk() without data', () => {
		const keys = [
			{ms: 0, open: 0},
			{ms: 100, open: 1},
			{ms: 300, open: 0},
		];
		expect(mouthAt(keys, 0.05)).toBeCloseTo(0.5);
		expect(mouthAt(keys, 0.2)).toBeCloseTo(0.5);
		expect(mouthAt(keys, 5)).toBe(0);
		const speech = [{start: 0, end: 1}];
		expect(talkSynced(0.05, keys, speech, 3)).toBeCloseTo(0.5);
		expect(talkSynced(0.5, null, speech, 3)).toBe(talk(0.5, speech, 3));
		expect(talkSynced(0.5, [], speech, 3)).toBe(talk(0.5, speech, 3));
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

const voiceAll = async (
	planPath: string,
	cacheArgs: string[],
	fetchImpl: FetchLike,
) => {
	const sample = await run(
		['sample', planPath, ...cacheArgs, '--confirm-spend', '--json'],
		fetchImpl,
	);
	const keys = (JSON.parse(sample.out).samples as {key: string}[]).flatMap(
		(s) => ['--voice', s.key],
	);
	await run(['approve', planPath, ...cacheArgs, ...keys]);
	return run(
		['generate', planPath, ...cacheArgs, '--confirm-spend', '--json'],
		fetchImpl,
	);
};

describe.skipIf(!hasFfmpeg)('dialogue scenes end to end', () => {
	test('one dialogue request, silent cards, per-scene tail, per-speaker words and mouths', async () => {
		const dir = tempDir();
		const cacheArgs = ['--cache', dir];
		const planPath = path.join(dir, 'audio-plan.json');
		writeFileSync(planPath, JSON.stringify(dialoguePlan()));
		const server = fakeElevenLabs({transcripts: null, creditsPerChar: 0.44});
		const gen = await voiceAll(planPath, cacheArgs, server.impl);
		expect(JSON.parse(gen.out).generated).toBe(1);
		const dialogueCalls = server.calls.filter((c) =>
			c.url.includes('text-to-dialogue'),
		);
		expect(dialogueCalls.length).toBe(1);

		const build = await run([
			'build',
			planPath,
			...cacheArgs,
			'--out',
			path.join(dir, 'pub'),
			'--json',
		]);
		expect(JSON.parse(build.out).issues).toEqual([]);
		const narration = JSON.parse(
			readFileSync(JSON.parse(build.out).narrationPath, 'utf8'),
		) as Narration;
		expect(narration.scenes.map((s) => s.id)).toEqual(['title', 'yard', 'end']);
		const [title, yard, end] = narration.scenes;
		expect([title.durationFrames, title.voice, title.captions]).toEqual([
			48,
			null,
			[],
		]);
		expect([end.durationFrames, end.voice]).toEqual([36, null]);
		expect(yard.fromFrame).toBe(48);
		// lead 8 + voice + scene tail 20
		expect(yard.durationFrames).toBe(8 + (yard.voice?.frames ?? 0) + 20);
		expect(narration.durationFrames).toBe(48 + yard.durationFrames + 36);
		expect(Object.keys(yard.mouth ?? {}).sort()).toEqual([
			'narrator',
			'nhac',
			'phong',
		]);
		expect(yard.lines?.map((l) => `${l.id}:${l.speaker}`)).toEqual([
			'y1:narrator',
			'y2:nhac',
			'y3:phong',
			'y4:nhac',
		]);
		// turns are in order and do not overlap
		const lines = yard.lines ?? [];
		for (let i = 1; i < lines.length; i++) {
			expect(lines[i].startMs).toBeGreaterThanOrEqual(lines[i - 1].endMs);
		}

		const words = yard.words ?? [];
		expect(
			words.filter((w) => w.speaker === 'phong').map((w) => w.text),
		).toEqual(['Anh', 'Hai', 'Đây', 'là', 'cái', 'gì']);
	}, 120_000);

	test('a story.ts built with createScript -> engine -> narration.json passes createTimeline validation', async () => {
		const {shot, beat, card} = createScript<'yard.wide' | 'yard.close'>(
			narratedPacing,
		);
		const story = {
			title: card('Tựa', 2),
			mo: beat('Mở', [
				shot(
					'yard.wide',
					'Toàn cảnh sân in',
					'Năm 1771, mưa đã tạnh trên đất Tây Sơn. Gió rừng lùa qua khe vách nứa.',
					'Năm phiến đá nằm im trong gian nhà in.',
				),
				shot(
					'yard.close',
					'Cận tay',
					'Hồ Nhạc đi tới đi lui,|cầm bản nháp đầy chữ Nôm.',
				),
			]),
			ket: card('Kết', 1.5),
		};
		// story captions keep the author's folds (\n) and draft timing
		expect(story.mo.captions[0].text).toContain('\n');
		const timeline = createTimeline(story, narratedPacing.fps);
		const {plan, config} = storyToPlan(story, {
			episode: 'story-compat',
			budgetCredits: 1000,
			fps: narratedPacing.fps,
			leadFrames: narratedPacing.leadFrames,
			narratorVoiceId: 'v-narrator',
			model: null,
			language: 'vi',
			voices: {},
			dialogueScenes: [],
		});
		const dir = tempDir();
		const cacheArgs = ['--cache', dir];
		const planPath = path.join(dir, 'audio-plan.json');
		writeFileSync(planPath, JSON.stringify(plan));
		writeFileSync(
			path.join(dir, 'night-audio.config.json'),
			JSON.stringify(config),
		);
		const server = fakeElevenLabs({transcripts: null, creditsPerChar: 0.44});
		await voiceAll(planPath, cacheArgs, server.impl);
		const build = await run([
			'build',
			planPath,
			...cacheArgs,
			'--out',
			path.join(dir, 'pub'),
			'--json',
		]);
		const narration = JSON.parse(
			readFileSync(JSON.parse(build.out).narrationPath, 'utf8'),
		);

		const result = timeline.narrationSchema.safeParse(narration);
		expect(
			result.success ? 'valid' : JSON.stringify(result.error.issues, null, 1),
		).toBe('valid');
		// the episode keeps the lip-sync data instead of stripping it
		if (result.success) {
			expect(Object.keys(result.data.scenes[1].mouth ?? {})).toEqual([
				'narrator',
			]);
			expect(result.data.scenes[0].voice).toBeNull();
		}
	}, 120_000);
});
