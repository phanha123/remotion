import type {ConcurrencyGroup} from './catalog';
import {redact, registerSecret} from './env';
import type {SpendGuard} from './ledger';

export type FetchLike = (
	input: string,
	init: {
		method: string;
		headers: Record<string, string>;
		body: string | FormData | null;
		signal: AbortSignal;
	},
) => Promise<Response>;

export type ApiResult = {
	status: number;
	json: unknown;
	audio: Uint8Array | null;
	requestId: string | null;
	// `character-cost` header (credits actually charged), if present.
	characterCost: number | null;
};

export class ElevenLabsError extends Error {
	status: number | null;
	// true when ElevenLabs may already have billed the request (5xx after the
	// body was sent, timeouts, dropped connections). Never retried.
	mayHaveBilled: boolean;

	constructor(message: string, status: number | null, mayHaveBilled: boolean) {
		super(redact(message));
		this.name = 'ElevenLabsError';
		this.status = status;
		this.mayHaveBilled = mayHaveBilled;
	}
}

const EXPLAIN: Record<number, string> = {
	400: 'Bad request (check text length, model and parameters).',
	401: 'Invalid API key.',
	402: 'Insufficient credits or billing restriction.',
	403: 'Key permissions, voice access or plan tier does not allow this.',
	404: 'Voice, model or resource not found.',
	422: 'Unsupported request settings.',
	429: 'Rate or concurrency limit reached.',
};

const createSemaphore = (limit: number) => {
	let active = 0;
	const waiting: (() => void)[] = [];
	return async <T>(task: () => Promise<T>): Promise<T> => {
		if (active >= limit) {
			await new Promise<void>((resolve) => {
				waiting.push(resolve);
			});
		}

		active++;
		try {
			return await task();
		} finally {
			active--;
			waiting.shift()?.();
		}
	};
};

export type ClientOptions = {
	apiKey: string;
	fetchImpl: FetchLike | null;
	baseUrl: string | null;
	timeoutMs: number | null;
	max429Retries: number | null;
	sleep: ((ms: number) => Promise<void>) | null;
	// Per-group concurrency limits of the subscription tier (from the catalog).
	concurrency: Record<ConcurrencyGroup, number>;
};

export type PaidRequest = {
	path: string;
	query: Record<string, string> | null;
	body: unknown;
	// multipart for STT / isolation uploads
	form: FormData | null;
	// null = undocumented group; the strictest limit is used
	group: ConcurrencyGroup | null;
	expect: 'json' | 'audio';
	// null = price unknown; the guard decides whether that is allowed
	estimatedCredits: number | null;
	label: string;
	guard: SpendGuard;
};

export const createClient = (options: ClientOptions) => {
	registerSecret(options.apiKey);
	const fetchImpl: FetchLike =
		options.fetchImpl ?? ((input, init) => fetch(input, init));
	const baseUrl = options.baseUrl ?? 'https://api.elevenlabs.io';
	const timeoutMs = options.timeoutMs ?? 180_000;
	const max429Retries = options.max429Retries ?? 4;
	const sleep =
		options.sleep ??
		((ms: number) =>
			new Promise<void>((resolve) => {
				setTimeout(resolve, ms);
			}));
	const gates = new Map<string, ReturnType<typeof createSemaphore>>();
	const gate = (group: ConcurrencyGroup | null) => {
		const key = group ?? 'unknown';
		let semaphore = gates.get(key);
		if (!semaphore) {
			const limits = Object.values(options.concurrency);
			semaphore = createSemaphore(
				group === null
					? Math.min(...limits)
					: (options.concurrency[group] ?? Math.min(...limits)),
			);
			gates.set(key, semaphore);
		}

		return semaphore;
	};

	const send = async ({
		method,
		pathname,
		query,
		body,
		form,
	}: {
		method: 'GET' | 'POST';
		pathname: string;
		query: Record<string, string> | null;
		body: unknown;
		form: FormData | null;
	}): Promise<Response> => {
		const url = new URL(pathname, baseUrl);
		for (const [k, v] of Object.entries(query ?? {})) {
			url.searchParams.set(k, v);
		}

		const headers: Record<string, string> = {'xi-api-key': options.apiKey};
		if (form === null && method === 'POST') {
			headers['Content-Type'] = 'application/json';
		}

		try {
			return await fetchImpl(url.toString(), {
				method,
				headers,
				body: form ?? (method === 'POST' ? JSON.stringify(body) : null),
				signal: AbortSignal.timeout(timeoutMs),
			});
		} catch {
			throw new ElevenLabsError(
				`ElevenLabs network error or timeout on ${pathname}. Not retried: the request may already have been billed. Check https://elevenlabs.io/app/history before retrying.`,
				null,
				method === 'POST',
			);
		}
	};

	const fail = async (response: Response, pathname: string, paid: boolean) => {
		// Read only the machine-readable status code, never echo the body.
		let detail = '';
		try {
			const parsed = (await response.json()) as {
				detail?: {status?: string; code?: string};
			};
			const code = parsed?.detail?.code ?? parsed?.detail?.status;
			if (typeof code === 'string' && /^[a-z_]{1,64}$/.test(code)) {
				detail = ` (${code})`;
			}
		} catch {
			// ignore
		}

		const serverError = response.status >= 500;
		throw new ElevenLabsError(
			`ElevenLabs HTTP ${response.status}${detail} on ${pathname}: ${
				EXPLAIN[response.status] ?? 'Request failed.'
			}${
				serverError && paid
					? ' Not retried: a server error after submission may still be billed. Check History first.'
					: ''
			}`,
			response.status,
			serverError && paid,
		);
	};

	const read = async (
		response: Response,
		expect: 'json' | 'audio',
	): Promise<ApiResult> => {
		const cost = response.headers.get('character-cost');
		const parsedCost = cost === null ? NaN : Number(cost);
		const base = {
			status: response.status,
			requestId:
				response.headers.get('request-id') ??
				response.headers.get('x-request-id'),
			characterCost: Number.isFinite(parsedCost) ? parsedCost : null,
		};
		if (expect === 'audio') {
			return {
				...base,
				json: null,
				audio: new Uint8Array(await response.arrayBuffer()),
			};
		}

		return {...base, json: await response.json(), audio: null};
	};

	// Free, read-only endpoints (models, voices, subscription, history).
	const get = async (pathname: string): Promise<unknown> => {
		const response = await send({
			method: 'GET',
			pathname,
			query: null,
			body: null,
			form: null,
		});
		if (!response.ok) {
			await fail(response, pathname, false);
		}

		return response.json();
	};

	const post = async (request: PaidRequest): Promise<ApiResult> => {
		request.guard.reserve(request.estimatedCredits, request.label);
		let charged: number | null = null;
		try {
			const result = await gate(request.group)(async () => {
				for (let attempt = 0; ; attempt++) {
					const response = await send({
						method: 'POST',
						pathname: request.path,
						query: request.query,
						body: request.body,
						form: request.form,
					});
					// 429 is rejected before generation, so it is safe to retry.
					if (response.status === 429 && attempt < max429Retries) {
						const retryAfter = Number(response.headers.get('retry-after'));
						await sleep(
							Number.isFinite(retryAfter) && retryAfter > 0
								? retryAfter * 1000
								: 1000 * 2 ** attempt,
						);
						continue;
					}

					if (!response.ok) {
						await fail(response, request.path, true);
					}

					return read(response, request.expect);
				}
			});
			charged = result.characterCost;
			return result;
		} catch (err) {
			// Keep the reservation if it may have been billed; release otherwise.
			if (!(err instanceof ElevenLabsError && err.mayHaveBilled)) {
				charged = 0;
			}

			throw err;
		} finally {
			request.guard.settle(request.estimatedCredits, charged);
		}
	};

	return {get, post};
};

export type Client = ReturnType<typeof createClient>;
