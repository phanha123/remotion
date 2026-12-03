import {describe, expect, test} from 'bun:test';
import {alignChunk, mapCharacters, validateAlignment} from '../align';
import {buildCaptions, foldCaption, paginate} from '../captions';
import {
	createCatalog,
	EMPTY_CONFIG,
	modelsFromApi,
	voicesFromApi,
} from '../catalog';
import {
	buildFfmpegArgs,
	placeTime,
	planScene,
	type SceneLine,
} from '../conform';
import {detectLanguage} from '../detect';
import {
	applyLexicons,
	buildPls,
	lexiconVersion,
	parseLexicon,
} from '../lexicon';
import {buildMouth, countSyllables} from '../mouth';
import {applyTextRules, displayWidth, parseTextRules} from '../normalize';
import {parseAudioPlan} from '../plan';
import {
	alignmentQa,
	alignTokens,
	compareTranscript,
	languageMatches,
	tokenize,
} from '../qa';
import {resolveLine} from '../resolve';
import {buildTtsChunks} from '../tts-request';
import {catalog, fakeAlignment, multilingualPlan} from './helpers';

const parse = (input: unknown) => parseAudioPlan(input, catalog, null);

describe('no network in tests', () => {
	test('the preload blocks real fetch', () => {
		expect(() => fetch('https://api.elevenlabs.io/v1/models')).toThrow(
			/Network access is disabled/,
		);
	});
});

describe('catalog (data-driven, no hardcoding)', () => {
	test('language support comes from the documented lists', () => {
		expect(catalog.supports('eleven_v4', 'vi')).toBe(true);
		expect(catalog.supports('eleven_flash_v2_5', 'vi')).toBe(true);
		expect(catalog.supports('eleven_multilingual_v2', 'vi')).toBe(false);
		expect(catalog.supports('eleven_multilingual_v2', 'ja')).toBe(true);
		expect(catalog.supports('eleven_v3', 'yue')).toBe(true);
		expect(catalog.supports('eleven_flash_v2_5', 'yue')).toBe(false);
		expect(catalog.supports('eleven_v4', 'zh-CN')).toBe(true);
		expect(catalog.supports('scribe_v3', 'vi')).toBeNull();
	});

	test('unverified values stay unknown instead of guessed', () => {
		expect(catalog.getModel('eleven_v4_turbo').maxCharsPerRequest).toBeNull();
		expect(catalog.getModel('eleven_v4').stitching).toBeNull();
		// measured in the live evaluation; anything not measured or documented stays null
		expect(catalog.rate('scribe_v3').measured).toBe(true);
		expect(
			catalog.rate('eleven_multilingual_sts_v2').creditsPerSecond,
		).toBeNull();
		expect(catalog.rate('eleven_multilingual_sts_v2').basis).toBe(
			'no rate configured',
		);
		expect(catalog.rate('eleven_v4').measured).toBe(true);
		expect(catalog.rate('eleven_flash_v2_5').measured).toBe(false);
		expect(catalog.concurrency(null)).toBe(2);
	});

	test('config overrides rates, models, languages and tier data', () => {
		const custom = createCatalog({
			...EMPTY_CONFIG,
			rates: {scribe_v3: {creditsPerSecond: 0.5, measured: true}},
			models: {my_model: {kind: 'tts', languages: ['vi'], audioTags: true}},
			languages: {th: {name: 'ไทย', unit: 'char', captionMaxCps: 12}},
		});
		expect(custom.rate('scribe_v3').creditsPerSecond).toBe(0.5);
		expect(custom.supports('my_model', 'vi')).toBe(true);
		expect(custom.language('th').known).toBe(true);
		expect(custom.language('th').unit).toBe('char');
		expect(() => createCatalog({...EMPTY_CONFIG, tier: 'gold'})).toThrow(
			/Unknown subscription tier/,
		);
	});

	test('maps GET /v1/models and GET /v2/voices responses', () => {
		const models = modelsFromApi([
			{
				model_id: 'eleven_v4',
				languages: [
					{language_id: 'vi', name: 'Vietnamese'},
					{language_id: 'en'},
				],
				maximum_text_length_per_request: 20000,
				can_do_text_to_speech: true,
				concurrency_group: 'tts',
			},
		]);
		expect(models.eleven_v4).toEqual({
			languages: ['vi', 'en'],
			maxCharsPerRequest: 20000,
			kind: 'tts',
			group: 'tts',
		});
		const voices = voicesFromApi({
			voices: [
				{
					voice_id: 'abc',
					name: 'Minh',
					verified_languages: [{language: 'vi', model_id: 'eleven_v4'}],
				},
			],
		});
		expect(voices[0].verifiedLanguages).toEqual([
			{language: 'vi', modelId: 'eleven_v4'},
		]);
	});
});

describe('language detection', () => {
	const cases: [string, string][] = [
		['Mưa đã tạnh. Gió rừng lùa qua khe vách nứa.', 'vi'],
		['Đợi gì nữa?', 'vi'],
		['The rain had stopped.', 'en'],
		['雨はやんだ。竹の壁のすきまから風が吹きこむ。', 'ja'],
		['カタカナだけ', 'ja'],
		['雨停了。风从竹墙的缝隙里吹进来。', 'zh'],
		['비가 그쳤다.', 'ko'],
		['Дождь закончился.', 'ru'],
		['ฝนหยุดแล้ว', 'th'],
	];
	for (const [text, lang] of cases) {
		test(`${lang}: ${text.slice(0, 16)}`, () => {
			expect(detectLanguage(text, catalog).language).toBe(lang);
		});
	}

	test('French accents are not mistaken for Vietnamese', () => {
		expect(detectLanguage('Café crème à la française', catalog).language).toBe(
			'en',
		);
	});

	test('mixed lines are flagged with secondary languages', () => {
		const d = detectLanguage('Hôm nay chúng ta học từ 東京 và ソウル', catalog);
		expect(d.language).toBe('vi');
		expect(d.mixed).toBe(true);
		expect(d.secondary).toContain('ja');
	});

	test('kanji-only text is zh with lower confidence', () => {
		const d = detectLanguage('東京大学', catalog);
		expect(d.language).toBe('zh');
		expect(d.confidence).toBeLessThan(0.9);
	});
});

describe('resolution: language, model, voice, emotion', () => {
	const plan = parse(multilingualPlan());
	const line = (id: string) => plan.lines.find((l) => l.id === id)!;

	test('per-language voices and final-stage model', () => {
		const ja = resolveLine(plan, line('ja1'), catalog);
		expect(ja.language).toBe('ja');
		expect(ja.languageSource).toBe('detected');
		expect(ja.voiceId).toBe('v-ja');
		expect(ja.model.id).toBe('eleven_v4');
	});

	test('emotion becomes an audio tag on tag-capable models', () => {
		const vi2 = resolveLine(plan, line('vi2'), catalog);
		expect(vi2.tag).toBe('calmly');
		const hero = resolveLine(plan, line('hero1'), catalog);
		expect(hero.tag).toBe('tense');
		expect(hero.voiceId).toBe('v-hero');
	});

	test('models without tags get a stability nudge instead', () => {
		const flashPlan = parse(
			multilingualPlan({
				speakers: {narrator: {voiceId: 'v', model: 'eleven_flash_v2_5'}},
				lines: [{id: 'a', scene: 's', text: 'Buồn quá.', emotion: 'sad'}],
			}),
		);
		const r = resolveLine(flashPlan, flashPlan.lines[0], catalog);
		expect(r.tag).toBeNull();
		expect(r.voiceSettings.stability).toBeCloseTo(0.4);
	});

	test('draft stage prefers the cheaper model', () => {
		const draft = parse(multilingualPlan({stage: 'draft'}));
		expect(resolveLine(draft, draft.lines[0], catalog).model.id).toBe(
			'eleven_flash_v2_5',
		);
	});

	test('falls back along the policy when a model lacks the language', () => {
		const yue = parse(
			multilingualPlan({
				stage: 'draft',
				speakers: {narrator: {voiceId: 'v'}},
				lines: [{id: 'a', scene: 's', text: '落雨啦', language: 'yue'}],
			}),
		);
		// flash has no yue -> next in the draft policy
		expect(resolveLine(yue, yue.lines[0], catalog).model.id).toBe(
			'eleven_v4_turbo',
		);
	});

	test('an explicit model that lacks the language is an error', () => {
		const bad = parse(
			multilingualPlan({
				speakers: {narrator: {voiceId: 'v', model: 'eleven_multilingual_v2'}},
				lines: [{id: 'a', scene: 's', text: 'Xin chào các bạn'}],
			}),
		);
		expect(() => resolveLine(bad, bad.lines[0], catalog)).toThrow(
			/does not support language "vi"/,
		);
	});

	test('missing voice for a language is an error naming the fix', () => {
		const bad = parse(
			multilingualPlan({
				speakers: {narrator: {voices: {vi: 'v-vi'}}},
				lines: [{id: 'a', scene: 's', text: 'Hello there'}],
			}),
		);
		expect(() => resolveLine(bad, bad.lines[0], catalog)).toThrow(/voices\.en/);
	});

	test('autoEmotion reads punctuation', () => {
		const auto = parse(
			multilingualPlan({
				autoEmotion: true,
				lines: [
					{id: 'a', scene: 's', text: 'Thật sao?'},
					{id: 'b', scene: 's', text: 'Đi thôi!'},
					{id: 'c', scene: 's', text: 'Có lẽ...'},
				],
			}),
		);
		expect(
			auto.lines.map((l) => resolveLine(auto, l, catalog).emotion),
		).toEqual(['curious', 'excited', 'hesitant']);
	});

	test('voice not verified for the language produces a warning', () => {
		const c = createCatalog(EMPTY_CONFIG);
		c.voices.set('v-en', {
			voiceId: 'v-en',
			name: 'Ava',
			verifiedLanguages: [{language: 'en', modelId: null}],
		});
		const p = parseAudioPlan(
			multilingualPlan({
				speakers: {narrator: {voiceId: 'v-en'}},
				lines: [{id: 'a', scene: 's', text: 'Xin chào các bạn'}],
			}),
			c,
			null,
		);
		expect(resolveLine(p, p.lines[0], c).warnings.join()).toContain(
			'not verified for vi',
		);
	});
});

describe('text normalization and lexicons', () => {
	test('spoken override and text rules never change the caption', () => {
		const p = parse(
			multilingualPlan({
				textRules: [
					{
						pattern: 'TP\\.HCM',
						replace: 'Thành phố Hồ Chí Minh',
						language: 'vi',
					},
				],
				lines: [{id: 'a', scene: 's', text: 'Tôi sống ở TP.HCM.'}],
			}),
		);
		const r = resolveLine(p, p.lines[0], catalog);
		expect(r.spoken).toBe('Tôi sống ở Thành phố Hồ Chí Minh.');
		expect(r.caption).toBe('Tôi sống ở TP.HCM.');
		expect(applyTextRules('a  b', [], 'vi')).toBe('a b');
		expect(() => parseTextRules([{pattern: '(', replace: ''}])).toThrow(
			/invalid/,
		);
	});

	test('local aliases respect word boundaries and CJK', () => {
		const lex = parseLexicon(
			{
				name: 'names',
				language: '*',
				rules: [
					{grapheme: 'Huệ', alias: 'Huệ ơi'},
					{grapheme: '東京', alias: 'とうきょう'},
				],
			},
			'test',
		);
		const v4 = catalog.getModel('eleven_v4');
		expect(applyLexicons('Nguyễn Huệ và Huệch', [lex], 'vi', v4).text).toBe(
			'Nguyễn Huệ ơi và Huệch',
		);
		expect(applyLexicons('東京へ行く', [lex], 'ja', v4).text).toBe(
			'とうきょうへ行く',
		);
	});

	test('phoneme-only rules: inline IPA on v4, warning on models without phonemes', () => {
		const lex = parseLexicon(
			{
				name: 'ipa',
				language: 'vi',
				rules: [{grapheme: 'Quy Nhơn', phoneme: 'kwi ɲəːn'}],
			},
			't',
		);
		expect(
			applyLexicons('Về Quy Nhơn', [lex], 'vi', catalog.getModel('eleven_v4'))
				.text,
		).toBe('Về /kwi ɲəːn/');
		const flash = applyLexicons(
			'Về Quy Nhơn',
			[lex],
			'vi',
			catalog.getModel('eleven_flash_v2_5'),
		);
		expect(flash.text).toBe('Về Quy Nhơn');
		expect(flash.warnings[0]).toContain('only a phoneme');
	});

	test('uploaded lexicons are sent as locators (max 3)', () => {
		const remote = (i: number) =>
			parseLexicon(
				{
					name: `r${i}`,
					language: 'vi',
					rules: [{grapheme: 'x', alias: 'y'}],
					remote: {id: `d${i}`, versionId: `v${i}`},
				},
				't',
			);
		const result = applyLexicons(
			'x',
			[1, 2, 3, 4].map(remote),
			'vi',
			catalog.getModel('eleven_v4'),
		);
		expect(result.locators.length).toBe(3);
		// the 4th is applied locally
		expect(result.text).toBe('y');
	});

	test('PLS output escapes XML and versions by content', () => {
		const lex = parseLexicon(
			{name: 'a', language: 'en', rules: [{grapheme: 'R&D', alias: 'R and D'}]},
			't',
		);
		expect(buildPls(lex)).toContain('<grapheme>R&amp;D</grapheme>');
		const other = parseLexicon(
			{
				name: 'b',
				language: 'en',
				rules: [{grapheme: 'R&D', alias: 'research'}],
			},
			't',
		);
		expect(lexiconVersion(lex)).not.toBe(lexiconVersion(other));
	});

	test('display width counts CJK as double', () => {
		expect(displayWidth('abc')).toBe(3);
		expect(displayWidth('雨はやんだ')).toBe(10);
		expect(displayWidth('비가')).toBe(4);
	});
});

describe('chunking across languages', () => {
	test('one request per scene/speaker/language/voice, language_code only where supported', () => {
		const chunks = buildTtsChunks(parse(multilingualPlan()), catalog);
		expect(chunks.map((c) => `${c.scene}:${c.speaker}:${c.language}`)).toEqual([
			'mo:narrator:vi',
			'mo:hero:vi',
			'en:narrator:en',
			'ja:narrator:ja',
			'zh:narrator:zh',
			'ko:narrator:ko',
		]);
		expect(chunks[0].body.text).toBe(
			'Mưa đã tạnh. Gió rừng lùa qua khe vách nứa.\n[calmly] Năm phiến đá nằm im trong gian nhà in.',
		);
		expect(chunks[3].body.language_code).toBe('ja');

		const v2 = buildTtsChunks(
			parse(
				multilingualPlan({
					speakers: {narrator: {voiceId: 'v', model: 'eleven_multilingual_v2'}},
					lines: [{id: 'a', scene: 's', text: 'こんにちは'}],
				}),
			),
			catalog,
		);
		expect(v2[0].body.language_code).toBeUndefined();
		expect(v2[0].body.voice_settings).toEqual({
			stability: 0.5,
			similarity_boost: 0.75,
		});
	});
});

describe('alignment', () => {
	test('exact alignment maps each line and strips the tag', () => {
		const [chunk] = buildTtsChunks(parse(multilingualPlan()), catalog);
		const lines = alignChunk(chunk, fakeAlignment(chunk.body.text as string));
		expect(lines.map((l) => l.id)).toEqual(['vi1', 'vi2']);
		expect(lines[1].spoken).toBe('Năm phiến đá nằm im trong gian nhà in.');
		expect(lines[1].start).toBeGreaterThan(lines[0].end);
		expect(lines[0].units.map((u) => u.text)).toEqual([
			'Mưa',
			'đã',
			'tạnh',
			'Gió',
			'rừng',
			'lùa',
			'qua',
			'khe',
			'vách',
			'nứa',
		]);
		expect(lines.every((l) => l.coverage === 1)).toBe(true);
	});

	test('CJK words come from Intl.Segmenter', () => {
		const chunks = buildTtsChunks(parse(multilingualPlan()), catalog);
		const ja = chunks.find((c) => c.language === 'ja')!;
		const [line] = alignChunk(ja, fakeAlignment(ja.body.text as string));
		expect(line.units.length).toBeGreaterThan(3);
		expect(line.units.map((u) => u.text).join('')).toBe(
			'雨はやんだ竹の壁のすきまから風が吹きこむ',
		);
	});

	test('server-side normalization still aligns by glyphs', () => {
		const sent = 'Năm 1771, anh em Tây Sơn khởi nghĩa.';
		const returned = 'Năm 1771 anh em Tây Sơn khởi nghĩa';
		const map = mapCharacters(sent, fakeAlignment(returned));
		expect(map.filter((m) => m !== null).length).toBe(
			[...sent].filter((c) => /[\p{L}\p{N}]/u.test(c)).length,
		);
	});

	test('rejects broken alignments', () => {
		expect(() =>
			validateAlignment(
				{
					characters: ['a'],
					character_start_times_seconds: [0],
					character_end_times_seconds: [],
				},
				null,
			),
		).toThrow(/lengths/);
		expect(() =>
			validateAlignment(
				{
					characters: ['a', 'b'],
					character_start_times_seconds: [1, 0.5],
					character_end_times_seconds: [1.1, 0.6],
				},
				null,
			),
		).toThrow(/monotonic/);
		expect(() =>
			validateAlignment(
				{
					characters: ['a'],
					character_start_times_seconds: [5],
					character_end_times_seconds: [6],
				},
				2,
			),
		).toThrow(/past the audio/);
	});
});

describe('conform plan', () => {
	const policy = catalog.policy.conform;
	const entry = (
		id: string,
		start: number,
		end: number,
		extra: Partial<SceneLine> = {},
	): SceneLine => ({
		line: {id, language: 'vi', start, end, units: [], coverage: 1, spoken: ''},
		speaker: 'n',
		source: 'a.mp3',
		sourceDuration: 20,
		chunkIndex: 0,
		lineIndex: 0,
		...extra,
	});

	test('contiguous lines share one cut; long pauses are shortened; speakers get a gap', () => {
		const plan = planScene(
			[
				entry('a', 0.2, 2.0, {lineIndex: 0}),
				entry('b', 2.4, 4.0, {lineIndex: 1}),
				entry('c', 7.0, 8.0, {lineIndex: 2}),
				entry('d', 0.1, 1.0, {source: 'b.mp3', speaker: 'hero', chunkIndex: 1}),
			],
			policy,
			null,
		);
		expect(plan.cuts.map((c) => c.kind)).toEqual([
			'audio',
			'audio',
			'silence',
			'audio',
		]);
		expect(plan.lineCut).toEqual({a: 0, b: 0, c: 1, d: 3});
		const [first] = plan.cuts as {from: number; to: number}[];
		expect(first.from).toBeCloseTo(0.2 - policy.leadPad);
		// the 3 s pause between b and c is shortened to exactly maxPause
		expect(placeTime(plan, 'c', 7.0) - placeTime(plan, 'b', 4.0)).toBeCloseTo(
			policy.maxPause,
			5,
		);
	});

	test('fitting a target uses tempo up to maxStretch, never truncation', () => {
		const lines = [entry('a', 0, 10)];
		const fit = planScene(lines, policy, 9.8);
		expect(fit.tempo).toBeGreaterThan(1);
		expect(fit.duration).toBeCloseTo(9.8, 5);
		expect(() => planScene(lines, policy, 5)).toThrow(/Shorten the text/);
	});

	test('ffmpeg graph has one labelled cut per segment and the policy chain', () => {
		const plan = planScene(
			[
				entry('a', 0.2, 2),
				entry('d', 0.1, 1, {source: 'b.mp3', speaker: 'h', chunkIndex: 1}),
			],
			policy,
			null,
		);
		const args = buildFfmpegArgs(plan, policy, 'out.mp3');
		const graph = args[args.indexOf('-filter_complex') + 1];
		expect(graph).toContain('[0:a]atrim=start=0.14');
		expect(graph).toContain('anullsrc');
		expect(graph).toContain('concat=n=3:v=0:a=1');
		expect(graph.endsWith(`${policy.chain}[out]`)).toBe(true);
		expect(args.filter((a) => a === '-i').length).toBe(2);
	});
});

describe('captions per language', () => {
	test('timing rule, minimum duration and non-overlap', () => {
		const {captions} = buildCaptions(
			[
				{text: 'Mưa đã tạnh.', language: 'vi', startMs: 333, endMs: 1000},
				{
					text: 'Gió rừng lùa qua khe vách nứa.',
					language: 'vi',
					startMs: 1100,
					endMs: 2900,
				},
			],
			catalog,
			{sceneEndMs: 4000, paginate: false},
		);
		expect(captions[0].startMs).toBe(278);
		expect(captions[0].endMs).toBe(1045);
		expect(captions[1].startMs).toBe(1045);
		expect(captions[1].endMs).toBe(3125);
		expect(captions[1].timestampMs).toBeNull();
	});

	test('CJK reading speed is enforced through the language profile', () => {
		const {captions, warnings} = buildCaptions(
			[
				{
					text: '雨はやんだ。竹の壁のすきまから風が吹きこむ。',
					language: 'ja',
					startMs: 0,
					endMs: 1500,
				},
			],
			catalog,
			{sceneEndMs: 2000, paginate: false},
		);
		expect(captions[0].endMs).toBe(2000);
		expect(warnings.join()).toContain('chars/s');
	});

	test('pagination splits at punctuation, by display width', () => {
		const ja = '雨はやんだ。竹の壁のすきまから風が吹きこむ。そして夜が来た。';
		const jaPages = paginate(ja, 26);
		expect(jaPages.length).toBeGreaterThan(1);
		expect(jaPages.every((p) => displayWidth(p) <= 26)).toBe(true);
		expect(jaPages.join('')).toBe(ja);
		expect(jaPages[0].endsWith('。')).toBe(true);
		const pages = paginate(
			'The rain had stopped, and the wind slipped through the bamboo walls of the printing house.',
			42,
		);
		expect(pages.length).toBe(3);
		expect(pages.every((p) => p.length <= 42)).toBe(true);
		const {captions} = buildCaptions(
			[{text: pages.join(' '), language: 'en', startMs: 0, endMs: 6000}],
			catalog,
			{sceneEndMs: 8000, paginate: true},
		);
		// a caption holds two 42-column lines, so 90 characters need 2 pages
		expect(captions.length).toBe(2);
		expect(captions[1].startMs).toBeGreaterThanOrEqual(captions[0].endMs);
	});
});

describe('caption folding (lines flagged by check-captions in the live evaluation)', () => {
	const cases: [string, number][] = [
		[
			'The rain had stopped. Wind slipped through the bamboo walls of the printing house.',
			42,
		],
		[
			'Năm 1771, mưa đã tạnh trên đất Tây Sơn. Gió rừng lùa qua khe vách nứa.',
			55,
		],
		['Năm phiến đá nằm im trong gian nhà in, giấy dó xếp chồng bên cạnh.', 55],
		['雨はやんだ。竹の壁のすきまから風が吹く。', 26],
		['雨停了。夜风从竹墙的缝隙里吹了进来。', 32],
	];
	for (const [text, max] of cases) {
		test(text.slice(0, 18), () => {
			const folded = foldCaption(text, max);
			const lines = folded.split('\n');
			expect(lines.length).toBe(2);
			expect(lines.every((l) => displayWidth(l) <= max)).toBe(true);
			// nothing lost or reordered
			expect(lines.join(' ').replace(/\s+/g, '')).toBe(
				text.replace(/\s+/g, ''),
			);
		});
	}

	test('prefers the sentence boundary when it is balanced enough', () => {
		expect(
			foldCaption(
				'Năm 1771, mưa đã tạnh trên đất Tây Sơn. Gió rừng lùa qua khe vách nứa.',
				55,
			),
		).toBe(
			'Năm 1771, mưa đã tạnh trên đất Tây Sơn.\nGió rừng lùa qua khe vách nứa.',
		);
	});

	test('short captions are untouched', () => {
		expect(foldCaption('Mưa đã tạnh.', 55)).toBe('Mưa đã tạnh.');
	});
});

describe('lip-sync', () => {
	test('syllable counts per language', () => {
		expect(countSyllables('nghiêng', 'vi', catalog)).toBe(1);
		expect(countSyllables('Tây', 'vi', catalog)).toBe(1);
		expect(countSyllables('beautiful', 'en', catalog)).toBe(3);
		expect(countSyllables('きょう', 'ja', catalog)).toBe(2);
		expect(countSyllables('東京', 'ja', catalog)).toBe(2);
		expect(countSyllables('바람', 'ko', catalog)).toBe(2);
		expect(countSyllables('...', 'en', catalog)).toBe(0);
	});

	test('keyframes are strictly increasing and closed at the end', () => {
		const keys = buildMouth(
			[
				{text: 'Mưa', startMs: 0, endMs: 300},
				{text: 'đã', startMs: 320, endMs: 500},
			],
			'vi',
			catalog,
		);
		for (let i = 1; i < keys.length; i++) {
			expect(keys[i].ms).toBeGreaterThan(keys[i - 1].ms);
		}

		expect(keys.at(-1)?.open).toBe(0);
		expect(Math.max(...keys.map((k) => k.open))).toBe(1);
	});
});

describe('QA: misread / missing / extra / repeat', () => {
	const words = (text: string) =>
		text
			.split(' ')
			.map((w, i) => ({text: w, start: i * 0.4, end: i * 0.4 + 0.3}));

	test('clean read passes', () => {
		const r = compareTranscript({
			lineId: 'a',
			script: 'Mưa đã tạnh.',
			language: 'vi',
			words: words('Mưa đã tạnh'),
			catalog,
		});
		expect(r.passed).toBe(true);
		expect(r.issues).toEqual([]);
	});

	test('classifies every error type in Vietnamese', () => {
		const r = compareTranscript({
			lineId: 'a',
			script: 'Gió rừng lùa qua khe vách nứa',
			language: 'vi',
			words: words('Gió rừng rừng lùa qua khe vạch'),
			catalog,
		});
		expect(r.issues.map((i) => `${i.kind}: ${i.detail}`)).toEqual([
			'repeat: "rừng" repeated',
			'misread: "vách" heard as "vạch"',
			'missing: "nứa" not spoken',
		]);
		expect(r.passed).toBe(false);
	});

	test('extra words that are not a repetition', () => {
		const r = compareTranscript({
			lineId: 'a',
			script: 'The rain stopped',
			language: 'en',
			words: words('The heavy rain stopped'),
			catalog,
		});
		expect(r.issues).toEqual([
			{
				lineId: 'a',
				kind: 'extra',
				detail: '"heavy" not in the script',
				at: 0.4,
			},
		]);
	});

	test('CJK compares characters, so word segmentation differences do not count', () => {
		const ok = compareTranscript({
			lineId: 'z',
			script: '雨停了。风从竹墙的缝隙里吹进来。',
			language: 'zh',
			words: [
				{text: '雨停了', start: 0, end: 1},
				{text: '风从竹墙的缝隙里吹进来', start: 1, end: 3},
			],
			catalog,
		});
		expect(ok.errors).toBe(0);
		const bad = compareTranscript({
			lineId: 'k',
			script: '비가 그쳤다',
			language: 'ko',
			words: [
				{text: '비가', start: 0, end: 0.5},
				{text: '비가', start: 0.5, end: 1},
				{text: '그쳤다', start: 1, end: 1.5},
			],
			catalog,
		});
		expect(bad.issues.map((i) => i.kind)).toEqual(['repeat']);
	});

	test('Japanese kana/kanji spelling variants from real STT are not errors', () => {
		// Real Scribe output for ja1 in the live evaluation (2026-12-02)
		const r = compareTranscript({
			lineId: 'ja1',
			script: '雨はやんだ。竹の壁のすきまから、夜の風が吹きこんでくる。',
			language: 'ja',
			words: [
				{text: '雨はやんだ。', start: 0.1, end: 1},
				{text: '竹の壁の隙間から、', start: 1.2, end: 2.7},
				{text: '夜の風が吹き込んでくる。', start: 2.9, end: 4.8},
			],
			catalog,
		});
		expect(r.errors).toBe(0);
		expect(r.spellingVariants).toBe(4);
		expect(r.passed).toBe(true);
		// a real misreading is still caught
		const bad = compareTranscript({
			lineId: 'ja2',
			script: '雨はやんだ。',
			language: 'ja',
			words: [{text: '雪はやんだ。', start: 0, end: 1}],
			catalog,
		});
		expect(bad.issues.map((i) => i.kind)).toEqual(['misread']);
	});

	test('tokenize and Levenshtein basics', () => {
		expect(tokenize('Hello, World!', 'en', catalog)).toEqual([
			'hello',
			'world',
		]);
		expect(tokenize('雨はやんだ。', 'ja', catalog)).toEqual([
			'雨',
			'は',
			'や',
			'ん',
			'だ',
		]);
		expect(alignTokens(['a', 'b'], ['a', 'c', 'b']).map((o) => o.op)).toEqual([
			'equal',
			'ins',
			'equal',
		]);
	});

	test('STT language codes (ISO 639-3) are matched per language', () => {
		expect(languageMatches('vi', 'vie', catalog)).toBe(true);
		expect(languageMatches('zh', 'cmn', catalog)).toBe(true);
		expect(languageMatches('zh', 'zho', catalog)).toBe(true);
		expect(languageMatches('ja', 'kor', catalog)).toBe(false);
		expect(languageMatches('ja', null, catalog)).toBeNull();
	});

	test('free alignment checks: coverage, long silence and outlier speed', () => {
		const base = (id: string, start: number, end: number, n: number) => ({
			id,
			language: 'vi',
			start,
			end,
			coverage: 1,
			spoken: '',
			units: Array.from({length: n}, (_, i) => ({
				text: `w${i}`,
				start: start + ((end - start) * i) / n,
				end: start + ((end - start) * (i + 0.8)) / n,
			})),
		});
		const lines = [
			base('a', 0, 2, 6),
			base('b', 3, 5, 6),
			base('c', 6, 8, 6),
			base('fast', 9, 9.5, 6),
		];
		lines[0] = {...lines[0], coverage: 0.8};
		lines[1].units[3] = {
			...lines[1].units[3],
			start: lines[1].units[2].end + 1.5,
		};
		const kinds = alignmentQa(lines, catalog).map(
			(i) => `${i.lineId}:${i.kind}`,
		);
		expect(kinds).toContain('a:low-coverage');
		expect(kinds).toContain('b:long-silence');
		expect(kinds).toContain('fast:too-fast');
	});
});
