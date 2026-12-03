import {type BinaryLike, createHash} from 'node:crypto';

// Bump when the meaning of a cached entry changes (never for refactors).
export const ENGINE_CACHE_VERSION = 1;

export const sha256 = (value: BinaryLike): string =>
	createHash('sha256').update(value).digest('hex');

// Deterministic JSON: object keys sorted, undefined dropped.
export const canonicalJson = (value: unknown): string =>
	JSON.stringify(value, (_key, v: unknown) => {
		if (v && typeof v === 'object' && !Array.isArray(v)) {
			return Object.fromEntries(
				Object.entries(v as Record<string, unknown>)
					.filter(([, inner]) => inner !== undefined)
					.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
			);
		}

		return v;
	});

// Everything that changes the generated audio must be part of `payload`
// (endpoint, model, voice, settings, text, dictionaries, seed, format...).
// Anything that does not (episode name, line ids, timestamps) must not be,
// so that the same sentence is never bought twice.
export const fingerprint = (kind: string, payload: unknown): string =>
	sha256(
		canonicalJson({engine: ENGINE_CACHE_VERSION, kind, payload}).normalize(
			'NFC',
		),
	);
