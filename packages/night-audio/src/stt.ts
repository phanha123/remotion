import {readFileSync} from 'node:fs';
import path from 'node:path';
import type {AudioCache} from './cache';
import type {Catalog} from './catalog';
import type {Client} from './client';
import {fingerprint, sha256} from './fingerprint';
import type {Ledger, SpendGuard} from './ledger';
import type {SttWord} from './qa';

// Scribe transcription used only for QA. Cached by audio hash + parameters,
// so re-checking the same take is free.

export type Transcript = {
	languageCode: string | null;
	languageProbability: number | null;
	text: string;
	words: SttWord[];
};

export const parseTranscript = (json: unknown): Transcript => {
	const r = json as Record<string, unknown>;
	const words = Array.isArray(r?.words) ? r.words : [];
	return {
		languageCode: typeof r?.language_code === 'string' ? r.language_code : null,
		languageProbability:
			typeof r?.language_probability === 'number'
				? r.language_probability
				: null,
		text: typeof r?.text === 'string' ? r.text : '',
		words: words
			.filter(
				(w): w is Record<string, unknown> =>
					typeof w === 'object' &&
					w !== null &&
					(w as {type?: unknown}).type !== 'spacing' &&
					(w as {type?: unknown}).type !== 'audio_event',
			)
			.map((w) => ({
				text: String(w.text ?? ''),
				start: typeof w.start === 'number' ? w.start : null,
				end: typeof w.end === 'number' ? w.end : null,
			})),
	};
};

export const transcribe = async ({
	audioPath,
	durationSeconds,
	language,
	model,
	catalog,
	client,
	cache,
	ledger,
	guard,
	episode,
}: {
	audioPath: string;
	durationSeconds: number | null;
	language: string;
	model: string;
	catalog: Catalog;
	client: Client;
	cache: AudioCache;
	ledger: Ledger;
	guard: SpendGuard;
	episode: string;
}): Promise<{transcript: Transcript; cached: boolean}> => {
	const bytes = new Uint8Array(readFileSync(audioPath));
	const params = {
		model_id: model,
		language_code: language,
		timestamps_granularity: 'word',
		tag_audio_events: 'true',
	};
	const fp = fingerprint('stt', {audio: sha256(bytes), params});
	const hit = cache.get('stt', fp);
	if (hit) {
		return {
			transcript: (hit.meta.extra as {transcript: Transcript}).transcript,
			cached: true,
		};
	}

	const rate = catalog.rate(model).creditsPerSecond;
	const estimated =
		rate === null || durationSeconds === null ? null : rate * durationSeconds;
	const form = new FormData();
	for (const [k, v] of Object.entries(params)) {
		form.append(k, v);
	}

	form.append('file', new Blob([bytes]), path.basename(audioPath));
	const result = await client.post({
		path: '/v1/speech-to-text',
		query: null,
		body: null,
		form,
		group: catalog.getModel(model).group,
		expect: 'json',
		estimatedCredits: estimated,
		label: `stt ${path.basename(audioPath)} (${language})`,
		guard,
	});
	const transcript = parseTranscript(result.json);
	cache.put(
		{
			kind: 'stt',
			fingerprint: fp,
			ext: null,
			model,
			requestId: result.requestId,
			characterCost: result.characterCost,
			durationSeconds,
			request: params,
			alignment: null,
			extra: {transcript},
		},
		null,
	);
	ledger.append({
		at: new Date().toISOString(),
		episode,
		kind: 'stt',
		model,
		fingerprint: fp,
		chars: 0,
		seconds: durationSeconds,
		estimatedCredits: estimated ?? 0,
		actualCredits: result.characterCost,
		requestId: result.requestId,
		cached: false,
	});
	return {transcript, cached: false};
};
