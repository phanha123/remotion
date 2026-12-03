import {describe, expect, test} from 'bun:test';
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from 'node:fs';
import path from 'node:path';
import {createCache} from '../cache';
import {parseEnvFile, redact, registerSecret, getApiKey, loadEnv} from '../env';
import {estimatePlan} from '../estimate';
import {canonicalJson, fingerprint, sha256} from '../fingerprint';
import {createLedger, createSpendGuard, summarizeLedger} from '../ledger';
import {scanLegacyCache, summarizeLegacy} from '../legacy';
import {parseAudioPlan} from '../plan';
import {buildTtsChunks} from '../tts-request';
import {catalog, FAKE_KEY, samplePlan, tempDir} from './helpers';
const parse = (input: unknown) => parseAudioPlan(input, catalog, null);
const chunksOf = (plan: ReturnType<typeof parse>) =>
	buildTtsChunks(plan, catalog);

describe('env', () => {
	test('parses .env without overriding existing variables', () => {
		const dir = tempDir();
		const file = path.join(dir, '.env');
		writeFileSync(
			file,
			'# c\nELEVENLABS_API_KEY="sk_fromfile123456"\nexport OTHER=a # note\nBAD LINE\n',
		);
		const target: Record<string, string | undefined> = {OTHER: 'kept'};
		loadEnv(file, target);
		expect(target.ELEVENLABS_API_KEY).toBe('sk_fromfile123456');
		expect(target.OTHER).toBe('kept');
		expect(parseEnvFile("A=1 # x\nB='q # not comment'")).toEqual({
			A: '1',
			B: 'q # not comment',
		});
	});

	test('missing key explains where to put it', () => {
		expect(() => getApiKey({})).toThrow(/repository-root \.env/);
	});

	test('redacts key patterns and registered secrets', () => {
		registerSecret('custom-secret-value');
		expect(redact(`a ${FAKE_KEY} b custom-secret-value`)).toBe(
			'a sk_*** b ***',
		);
	});
});

describe('fingerprint', () => {
	test('ignores key order and Unicode normalization form', () => {
		const nfc = 'Mưa đã tạnh'.normalize('NFC');
		const nfd = 'Mưa đã tạnh'.normalize('NFD');
		expect(nfc).not.toBe(nfd);
		expect(fingerprint('tts', {a: 1, text: nfc})).toBe(
			fingerprint('tts', {text: nfd, a: 1}),
		);
		expect(canonicalJson({b: 1, a: undefined, c: [2, {z: 1, y: 2}]})).toBe(
			'{"b":1,"c":[2,{"y":2,"z":1}]}',
		);
	});

	test('changes when anything audible changes', () => {
		expect(fingerprint('tts', {text: 'a'})).not.toBe(
			fingerprint('tts', {text: 'b'}),
		);
		expect(fingerprint('tts', {text: 'a'})).not.toBe(
			fingerprint('sfx', {text: 'a'}),
		);
	});
});

describe('cache', () => {
	const entry = (fp: string) => ({
		kind: 'tts' as const,
		fingerprint: fp,
		ext: 'mp3',
		model: 'eleven_v4',
		requestId: 'req',
		characterCost: 5,
		durationSeconds: 1.5,
		request: {text: 'x'},
		alignment: null,
		extra: null,
	});

	test('round-trips and verifies the audio hash', () => {
		const cache = createCache(tempDir());
		const fp = sha256('one');
		const put = cache.put(entry(fp), new Uint8Array([9, 8, 7]));
		const hit = cache.get('tts', fp);
		expect(hit?.audioPath).toBe(put.audioPath);
		expect(hit?.meta.characterCost).toBe(5);
		expect(cache.list('tts')).toEqual([fp]);

		// tampered audio is a miss, never a silent hit
		writeFileSync(put.audioPath as string, new Uint8Array([0]));
		expect(cache.get('tts', fp)).toBeNull();
	});

	test('no temp files remain and missing entries are misses', () => {
		const dir = tempDir();
		const cache = createCache(dir);
		cache.put(entry(sha256('two')), new Uint8Array([1]));
		expect(
			readdirSync(path.join(dir, 'tts')).some((f) => f.endsWith('.tmp')),
		).toBe(false);
		expect(cache.get('tts', sha256('nope'))).toBeNull();
	});

	test('sidecars never contain keys', () => {
		const dir = tempDir();
		const cache = createCache(dir);
		const fp = sha256('three');
		cache.put({...entry(fp), request: {note: FAKE_KEY}}, new Uint8Array([1]));
		expect(
			readFileSync(path.join(dir, 'tts', `${fp}.json`), 'utf8'),
		).not.toContain(FAKE_KEY);
	});
});

describe('plan', () => {
	test('applies defaults', () => {
		const plan = parse(samplePlan());
		expect(plan.outputFormat).toBe('mp3_44100_192');
		expect(plan.chunkChars).toBeNull();
		expect(catalog.policy.chunkChars).toBe(2500);
		expect(plan.speakers.narrator.stability).toBe(0.5);
		expect(plan.lines[2].speaker).toBe('hero');
	});

	test('reports every problem at once', () => {
		const bad = samplePlan({
			episode: 'Bad Name',
			outputFormat: 'pcm_44100',
			lines: [
				{id: 'a', scene: 's', text: '[whispers] hi'},
				{id: 'a', scene: 's', speaker: 'ghost', text: 'x'},
			],
		});
		const message = (() => {
			try {
				parse(bad);
				return '';
			} catch (e) {
				return (e as Error).message;
			}
		})();
		expect(message).toContain('kebab-case');
		expect(message).toContain('creator tier');
		expect(message).toContain('direction');
		expect(message).toContain('duplicated');
		expect(message).toContain('ghost');
	});
});

describe('tts chunks', () => {
	test('groups by scene and speaker, adds audio tags, tracks line spans', () => {
		const chunks = chunksOf(parse(samplePlan()));
		expect(chunks.map((c) => [c.scene, c.speaker, c.lineIds])).toEqual([
			['s1', 'narrator', ['l1', 'l2']],
			['s1', 'hero', ['l3']],
			['s2', 'narrator', ['l4']],
		]);
		const first = chunks[0];
		expect(first.body.text).toBe(
			'Mưa đã tạnh. Gió rừng lùa qua khe vách nứa.\n[warmly] Năm phiến đá nằm im trong gian nhà in.',
		);
		const text = first.body.text as string;
		expect(
			text.slice(first.lineSpans[1].start, first.lineSpans[1].end),
		).toStartWith('[warmly]');
		expect(first.body.voice_settings).toEqual({
			stability: 0.5,
			similarity_boost: 0.75,
		});
		expect(first.body.model_id).toBe('eleven_v4');
		expect(first.body.language_code).toBe('vi');
		expect(first.path).toBe(
			'/v1/text-to-speech/voice-narrator/with-timestamps',
		);
	});

	test('fingerprints ignore episode name and line ids (reuse across episodes)', () => {
		const a = chunksOf(parse(samplePlan()));
		const renamed = samplePlan({episode: 'other-episode'});
		(renamed.lines as {id: string}[]).forEach((l, i) => {
			l.id = `x${i}`;
		});
		const b = chunksOf(parse(renamed));
		expect(b.map((c) => c.fingerprint)).toEqual(a.map((c) => c.fingerprint));
	});

	test('splits long scenes at chunkChars', () => {
		const lines = Array.from({length: 30}, (_, i) => ({
			id: `l${i}`,
			scene: 's',
			text: 'Câu chuyện kể rằng ngày xửa ngày xưa có một người.',
		}));
		const chunks = chunksOf(parse(samplePlan({lines, chunkChars: 400})));
		expect(chunks.length).toBeGreaterThan(3);
		for (const chunk of chunks) {
			expect(chunk.chars).toBeLessThanOrEqual(400);
		}

		expect(chunks.flatMap((c) => c.lineIds)).toEqual(lines.map((l) => l.id));
	});

	test('rejects models without Vietnamese and drops tags/style where unsupported', () => {
		expect(() =>
			chunksOf(
				parse(
					samplePlan({
						voices: {narrator: {voiceId: 'v', model: 'eleven_multilingual_v2'}},
						lines: [{id: 'a', scene: 's', text: 'x'}],
					}),
				),
			),
		).toThrow(/does not support language/);

		const [flash] = chunksOf(
			parse(
				samplePlan({
					voices: {
						narrator: {voiceId: 'v', model: 'eleven_flash_v2_5', speed: 0.95},
					},
					lines: [{id: 'a', scene: 's', text: 'x', direction: 'sad'}],
				}),
			),
		);
		expect(flash.body.text).toBe('x');
		expect(flash.body.voice_settings).toEqual({
			stability: 0.5,
			similarity_boost: 0.75,
			speed: 0.95,
		});
		expect(flash.warnings[0]).toContain('no audio tags');

		const [v4] = chunksOf(
			parse(
				samplePlan({
					voices: {narrator: {voiceId: 'v', model: 'eleven_v4', style: 0.3}},
					lines: [{id: 'a', scene: 's', text: 'x'}],
				}),
			),
		);
		expect(v4.body.voice_settings).toEqual({
			stability: 0.5,
			similarity_boost: 0.75,
		});
		expect(v4.warnings[0]).toContain('ignores style');
	});
});

describe('schema 1 backward compatibility', () => {
	test('requests and fingerprints are identical to Phase 1', () => {
		expect(chunksOf(parse(samplePlan())).map((c) => c.fingerprint)).toEqual([
			'db98ad7e6cbe8237982644356b8d732d3908a0a7f9c2602bdb04d164a6222783',
			'00adc9d4180a3e231e1649463121d7095ec111316f4c2a15c1e2aca91272880f',
			'ccfeb990c094122937ca7a49dc0b2f62962b09c38b3f4657afc4efe131bd5d20',
		]);
		const withExtras = samplePlan({
			dictionaries: [{pronunciation_dictionary_id: 'd1', version_id: 'v1'}],
			voices: {
				narrator: {voiceId: 'voice-narrator', model: 'eleven_v4', seed: 7},
				hero: {voiceId: 'voice-hero', model: 'eleven_v4'},
			},
		});
		expect(chunksOf(parse(withExtras)).map((c) => c.fingerprint)).toEqual([
			'70cbaae7fdd86f9a1bf2420b4a4e9d8e6ef2aec7a289aaeb0f93c0e73a627080',
			'acf8ff72e8073aed9889c765a78efcb89eccdda4e408ffc45d76a41136271fba',
			'4b50a962c47c2c7174971d3113880d7435cae2b4fa6d7b07649ea7f27ebf7413',
		]);
	});
});

describe('estimate', () => {
	test('uses measured 0.44 credits/char for v4 and subtracts cache hits', () => {
		const plan = parse(samplePlan());
		const cache = createCache(tempDir());
		const before = estimatePlan(plan, catalog, cache, []);
		expect(before.requests).toBe(3);
		expect(before.cachedRequests).toBe(0);
		expect(before.billableChars).toBe(before.totalChars);
		expect(before.estimatedCredits).toBe(Math.ceil(before.totalChars * 0.44));
		expect(before.withinBudget).toBe(true);

		const first = chunksOf(plan)[0];
		cache.put(
			{
				kind: 'tts',
				fingerprint: first.fingerprint,
				ext: 'mp3',
				model: 'eleven_v4',
				requestId: null,
				characterCost: null,
				durationSeconds: 1,
				request: null,
				alignment: null,
				extra: null,
			},
			new Uint8Array([1]),
		);
		const after = estimatePlan(plan, catalog, cache, []);
		expect(after.cachedRequests).toBe(1);
		expect(after.billableChars).toBe(before.totalChars - first.chars);
	});

	test('flags plans over budget', () => {
		const estimate = estimatePlan(
			parse(samplePlan({budgetCredits: 1})),
			catalog,
			createCache(tempDir()),
			[],
		);
		expect(estimate.withinBudget).toBe(false);
	});
});

describe('ledger and spend guard', () => {
	test('summarizes real vs estimated cost per episode', () => {
		const ledger = createLedger(path.join(tempDir(), 'ledger.jsonl'));
		const base = {
			at: '',
			kind: 'tts',
			model: 'eleven_v4',
			fingerprint: 'f',
			seconds: null,
			requestId: null,
		};
		ledger.append({
			...base,
			episode: 'a',
			chars: 100,
			estimatedCredits: 44,
			actualCredits: 50,
			cached: false,
		});
		ledger.append({
			...base,
			episode: 'a',
			chars: 100,
			estimatedCredits: 44,
			actualCredits: null,
			cached: true,
		});
		ledger.append({
			...base,
			episode: 'b',
			chars: 10,
			estimatedCredits: 5,
			actualCredits: 5,
			cached: false,
		});
		const a = summarizeLedger(ledger.read(), 'a');
		expect(a).toEqual({
			requests: 2,
			paidRequests: 1,
			cacheHits: 1,
			chars: 100,
			credits: 50,
			actualVsEstimate: 1.136,
		});
		expect(summarizeLedger(ledger.read(), null).credits).toBe(55);
	});

	test('guard tracks reservations and settlements', () => {
		const guard = createSpendGuard({
			confirmed: true,
			budgetCredits: 100,
			allowUnpriced: false,
		});
		guard.reserve(40, 'a');
		guard.settle(40, 30);
		expect(guard.spent()).toBe(30);
		expect(guard.remaining()).toBe(70);
		expect(() => guard.reserve(80, 'b')).toThrow(/budget/);
	});
});

describe('legacy cache (read-only)', () => {
	test('indexes valid takes and approvals and reports problems', () => {
		const dir = tempDir();
		const audio = new Uint8Array([1, 2, 3]);
		const good = sha256('good');
		writeFileSync(path.join(dir, `${good}.mp3`), audio);
		writeFileSync(
			path.join(dir, `${good}.mp3.json`),
			JSON.stringify({
				provider: 'elevenlabs',
				fingerprint: good,
				audioSha256: sha256(audio),
				durationSeconds: 2.5,
				requestId: 'r',
				createdAt: 'now',
			}),
		);
		const broken = sha256('broken');
		writeFileSync(path.join(dir, `${broken}.mp3`), new Uint8Array([0]));
		writeFileSync(
			path.join(dir, `${broken}.mp3.json`),
			JSON.stringify({
				fingerprint: broken,
				audioSha256: sha256(audio),
				durationSeconds: 1,
			}),
		);
		writeFileSync(
			path.join(dir, `${sha256('voice')}.tay-son.approved.json`),
			JSON.stringify({
				voiceFingerprint: sha256('voice'),
				sampleFingerprint: good,
				approvedAt: '2026-11-20',
			}),
		);
		const before = readdirSync(dir).sort();
		const summary = summarizeLegacy(scanLegacyCache(dir, {verifyHashes: true}));
		expect(summary.entries).toBe(2);
		expect(summary.valid).toBe(1);
		expect(summary.audioSeconds).toBe(3);
		expect(summary.problems[0]).toContain('hash mismatch');
		expect(summary.approvals[0].project).toBe('tay-son');
		expect(readdirSync(dir).sort()).toEqual(before);
	});

	test('missing directory is empty, not an error', () => {
		const missing = path.join(tempDir(), 'none');
		expect(existsSync(missing)).toBe(false);
		expect(scanLegacyCache(missing, {verifyHashes: true}).entries).toEqual([]);
		mkdirSync(missing);
	});
});
