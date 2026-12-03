import {describe, expect, test} from 'bun:test';
import {createClient, ElevenLabsError, type PaidRequest} from '../client';
import {createSpendGuard, NO_SPEND} from '../ledger';
import {CONCURRENCY, FAKE_KEY, json, mockFetch} from './helpers';

const audioResponse = (headers: Record<string, string> = {}) =>
	new Response(new Uint8Array([1, 2, 3]), {
		status: 200,
		headers: {'content-type': 'audio/mpeg', ...headers},
	});

const makeRequest = (overrides: Partial<PaidRequest> = {}): PaidRequest => ({
	path: '/v1/text-to-speech/v/with-timestamps',
	query: {output_format: 'mp3_44100_192'},
	body: {text: 'Xin chào'},
	form: null,
	group: 'tts',
	expect: 'json',
	estimatedCredits: 10,
	label: 'test',
	guard: createSpendGuard({
		confirmed: true,
		budgetCredits: 100,
		allowUnpriced: false,
	}),
	...overrides,
});

const noSleep = () => Promise.resolve();

const client = (impl: ReturnType<typeof mockFetch>['impl'], retries = 4) =>
	createClient({
		apiKey: FAKE_KEY,
		fetchImpl: impl,
		baseUrl: null,
		timeoutMs: null,
		max429Retries: retries,
		sleep: noSleep,
		concurrency: CONCURRENCY,
	});

describe('client', () => {
	test('sends key header, query and JSON body; reads cost and request id', async () => {
		const mock = mockFetch([
			() =>
				json({audio_base64: 'AA=='}, 200, {
					'character-cost': '42',
					'request-id': 'req_1',
				}),
		]);
		const result = await client(mock.impl).post(makeRequest());
		expect(result.characterCost).toBe(42);
		expect(result.requestId).toBe('req_1');
		expect(mock.calls[0].url).toBe(
			'https://api.elevenlabs.io/v1/text-to-speech/v/with-timestamps?output_format=mp3_44100_192',
		);
		expect(mock.calls[0].headers['xi-api-key']).toBe(FAKE_KEY);
		expect(mock.calls[0].body).toEqual({text: 'Xin chào'});
	});

	test('returns raw audio bytes when expecting audio', async () => {
		const mock = mockFetch([() => audioResponse()]);
		const result = await client(mock.impl).post(makeRequest({expect: 'audio'}));
		expect(Array.from(result.audio ?? [])).toEqual([1, 2, 3]);
	});

	test('refuses to send anything without spend confirmation', async () => {
		const mock = mockFetch([() => json({})]);
		await expect(
			client(mock.impl).post(makeRequest({guard: NO_SPEND})),
		).rejects.toThrow(/not confirmed/);
		expect(mock.calls.length).toBe(0);
	});

	test('refuses requests that would exceed the budget', async () => {
		const mock = mockFetch([() => json({})]);
		const guard = createSpendGuard({
			confirmed: true,
			budgetCredits: 5,
			allowUnpriced: false,
		});
		await expect(client(mock.impl).post(makeRequest({guard}))).rejects.toThrow(
			/exceed the budget/,
		);
		expect(mock.calls.length).toBe(0);
	});

	test('retries 429 (not billed) and then succeeds', async () => {
		const mock = mockFetch([
			() => json({detail: {code: 'concurrent_limit_exceeded'}}, 429),
			() => json({detail: {code: 'rate_limit_exceeded'}}, 429),
			() => json({ok: true}, 200, {'character-cost': '7'}),
		]);
		const guard = createSpendGuard({
			confirmed: true,
			budgetCredits: 100,
			allowUnpriced: false,
		});
		const result = await client(mock.impl).post(makeRequest({guard}));
		expect(result.json).toEqual({ok: true});
		expect(mock.calls.length).toBe(3);
		// settled to the real cost, not the estimate
		expect(guard.spent()).toBe(7);
	});

	test('gives up after the 429 retry limit and releases the reservation', async () => {
		const mock = mockFetch([
			() => json({detail: {code: 'rate_limit_exceeded'}}, 429),
		]);
		const guard = createSpendGuard({
			confirmed: true,
			budgetCredits: 100,
			allowUnpriced: false,
		});
		const error = await client(mock.impl, 2)
			.post(makeRequest({guard}))
			.catch((e: unknown) => e);
		expect(error).toBeInstanceOf(ElevenLabsError);
		expect((error as ElevenLabsError).message).toContain('rate_limit_exceeded');
		expect(mock.calls.length).toBe(3);
		expect(guard.spent()).toBe(0);
	});

	test('never retries 5xx and keeps the reservation (may be billed)', async () => {
		const mock = mockFetch([() => json({detail: 'boom'}, 500)]);
		const guard = createSpendGuard({
			confirmed: true,
			budgetCredits: 100,
			allowUnpriced: false,
		});
		const error = (await client(mock.impl)
			.post(makeRequest({guard}))
			.catch((e: unknown) => e)) as ElevenLabsError;
		expect(error.mayHaveBilled).toBe(true);
		expect(error.message).toContain('History');
		expect(mock.calls.length).toBe(1);
		expect(guard.spent()).toBe(10);
	});

	test('never retries network failures', async () => {
		let calls = 0;
		const failing = createClient({
			apiKey: FAKE_KEY,
			fetchImpl: () => {
				calls++;
				return Promise.reject(new Error(`socket closed ${FAKE_KEY}`));
			},
			baseUrl: null,
			timeoutMs: null,
			max429Retries: 4,
			sleep: noSleep,
			concurrency: CONCURRENCY,
		});
		const error = (await failing
			.post(makeRequest())
			.catch((e: unknown) => e)) as ElevenLabsError;
		expect(calls).toBe(1);
		expect(error.mayHaveBilled).toBe(true);
		expect(error.message).not.toContain(FAKE_KEY);
	});

	test('client errors (4xx) are not billed and never echo the body or key', async () => {
		const mock = mockFetch([
			() => json({detail: {status: 'invalid_api_key', message: FAKE_KEY}}, 401),
		]);
		const guard = createSpendGuard({
			confirmed: true,
			budgetCredits: 100,
			allowUnpriced: false,
		});
		const error = (await client(mock.impl)
			.post(makeRequest({guard}))
			.catch((e: unknown) => e)) as ElevenLabsError;
		expect(error.status).toBe(401);
		expect(error.mayHaveBilled).toBe(false);
		expect(error.message).toContain('invalid_api_key');
		expect(error.message).not.toContain(FAKE_KEY);
		expect(guard.spent()).toBe(0);
	});

	test('limits concurrency per group', async () => {
		let active = 0;
		let peak = 0;
		const slow = createClient({
			apiKey: FAKE_KEY,
			fetchImpl: async () => {
				active++;
				peak = Math.max(peak, active);
				await new Promise((r) => {
					setTimeout(r, 5);
				});
				active--;
				return json({});
			},
			baseUrl: null,
			timeoutMs: null,
			max429Retries: 0,
			sleep: noSleep,
			concurrency: CONCURRENCY,
		});
		const guard = createSpendGuard({
			confirmed: true,
			budgetCredits: 1000,
			allowUnpriced: false,
		});
		await Promise.all(
			Array.from({length: 6}, () =>
				slow.post(makeRequest({group: 'music', guard})),
			),
		);
		expect(peak).toBe(2);
	});
});

describe('client: unknown prices and groups', () => {
	test('unpriced requests are refused unless explicitly allowed', async () => {
		const mock = mockFetch([() => json({}, 200, {'character-cost': '12'})]);
		const strict = createSpendGuard({
			confirmed: true,
			budgetCredits: 100,
			allowUnpriced: false,
		});
		await expect(
			client(mock.impl).post(
				makeRequest({estimatedCredits: null, guard: strict}),
			),
		).rejects.toThrow(/price is unknown/);
		expect(mock.calls.length).toBe(0);

		const lenient = createSpendGuard({
			confirmed: true,
			budgetCredits: 100,
			allowUnpriced: true,
		});
		await client(mock.impl).post(
			makeRequest({estimatedCredits: null, guard: lenient}),
		);
		// settled to the cost ElevenLabs reported
		expect(lenient.spent()).toBe(12);
	});

	test('an undocumented concurrency group uses the strictest limit', async () => {
		let active = 0;
		let peak = 0;
		const c = createClient({
			apiKey: FAKE_KEY,
			fetchImpl: async () => {
				active++;
				peak = Math.max(peak, active);
				await new Promise((r) => {
					setTimeout(r, 5);
				});
				active--;
				return json({});
			},
			baseUrl: null,
			timeoutMs: null,
			max429Retries: 0,
			sleep: noSleep,
			concurrency: CONCURRENCY,
		});
		const guard = createSpendGuard({
			confirmed: true,
			budgetCredits: 1000,
			allowUnpriced: false,
		});
		await Promise.all(
			Array.from({length: 5}, () => c.post(makeRequest({group: null, guard}))),
		);
		expect(peak).toBe(Math.min(...Object.values(CONCURRENCY)));
	});
});
