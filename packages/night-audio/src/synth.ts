import {existsSync, readdirSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {validateAlignment} from './align';
import type {AudioCache, CacheHit, CharacterAlignment} from './cache';
import type {Catalog} from './catalog';
import {outputExtension} from './catalog';
import type {Client} from './client';
import {ttsCredits} from './estimate';
import {fingerprint} from './fingerprint';
import type {Ledger, SpendGuard} from './ledger';
import {writeJsonAtomic} from './narration';
import type {AudioPlan} from './plan';
import {buildTtsChunks, type TtsChunk} from './tts-request';

// sample -> approve -> generate. Every paid call goes through the guard, every
// result into the content-addressed cache and the ledger. A cached chunk is
// never requested again.

export type VoiceKey = {
	key: string;
	speaker: string;
	language: string;
	model: string;
	voiceId: string;
};

// What a listener approves: this voice, on this model, in this language.
export const voiceKeyOf = (chunk: TtsChunk): VoiceKey => ({
	key: fingerprint('voice', {
		model: chunk.model,
		voiceId: chunk.voiceId,
		language: chunk.language,
	}).slice(0, 24),
	speaker: chunk.speaker,
	language: chunk.language,
	model: chunk.model,
	voiceId: chunk.voiceId,
});

export type Approval = VoiceKey & {
	sampleFingerprint: string;
	approvedAt: string;
};

export const approvalsDir = (cache: AudioCache) =>
	path.join(cache.dir, 'approvals');

export const readApprovals = (cache: AudioCache): Map<string, Approval> => {
	const dir = approvalsDir(cache);
	const map = new Map<string, Approval>();
	if (!existsSync(dir)) {
		return map;
	}

	for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
		try {
			const a = JSON.parse(
				readFileSync(path.join(dir, file), 'utf8'),
			) as Approval;
			map.set(a.key, a);
		} catch {
			// ignore unreadable approvals
		}
	}

	return map;
};

export type ChunkResult = {chunk: TtsChunk; hit: CacheHit; cached: boolean};

type TimestampsResponse = {
	audio_base64?: unknown;
	alignment?: unknown;
	normalized_alignment?: unknown;
	voice_segments?: unknown;
};

export const synthesizeChunks = async ({
	chunks,
	catalog,
	client,
	cache,
	ledger,
	guard,
	episode,
	calibration,
}: {
	chunks: TtsChunk[];
	catalog: Catalog;
	client: Client;
	cache: AudioCache;
	ledger: Ledger;
	guard: SpendGuard;
	episode: string;
	calibration: Record<string, number>;
}): Promise<ChunkResult[]> => {
	let failure: unknown = null;
	const run = async (chunk: TtsChunk): Promise<ChunkResult | null> => {
		const hit = cache.get(chunk.cacheKind, chunk.fingerprint);
		if (hit) {
			ledger.append({
				at: new Date().toISOString(),
				episode,
				kind: chunk.cacheKind,
				model: chunk.model,
				fingerprint: chunk.fingerprint,
				chars: chunk.chars,
				seconds: hit.meta.durationSeconds,
				estimatedCredits: 0,
				actualCredits: null,
				requestId: hit.meta.requestId,
				cached: true,
			});
			return {chunk, hit, cached: true};
		}

		// Stop scheduling new paid requests after the first failure.
		if (failure !== null) {
			return null;
		}

		const estimated = ttsCredits(
			catalog,
			chunk.model,
			chunk.chars,
			calibration,
		);
		try {
			const result = await client.post({
				path: chunk.path,
				query: chunk.query,
				body: chunk.body,
				form: null,
				group: catalog.getModel(chunk.model).group,
				expect: 'json',
				estimatedCredits: estimated,
				label: `tts ${chunk.scene}/${chunk.speaker}/${chunk.language} (${chunk.chars} chars)`,
				guard,
			});
			const json = result.json as TimestampsResponse;
			if (typeof json?.audio_base64 !== 'string') {
				throw new Error('ElevenLabs response has no audio_base64.');
			}

			const audio = new Uint8Array(Buffer.from(json.audio_base64, 'base64'));
			const alignment = validateAlignment(
				json.alignment ?? json.normalized_alignment,
				null,
			) as CharacterAlignment;
			const duration = alignment.character_end_times_seconds.at(-1) ?? null;
			const stored = cache.put(
				{
					kind: chunk.cacheKind,
					fingerprint: chunk.fingerprint,
					ext: outputExtension(chunk.query.output_format),
					model: chunk.model,
					requestId: result.requestId,
					characterCost: result.characterCost,
					durationSeconds: duration,
					request: {path: chunk.path, query: chunk.query, body: chunk.body},
					alignment,
					extra: {
						language: chunk.language,
						speaker: chunk.speaker,
						lineIds: chunk.lineIds,
						normalizedAlignment: json.normalized_alignment ?? null,
						// Text to Dialogue: who speaks where
						voiceSegments: json.voice_segments ?? null,
					},
				},
				audio,
			);
			ledger.append({
				at: new Date().toISOString(),
				episode,
				kind: chunk.cacheKind,
				model: chunk.model,
				fingerprint: chunk.fingerprint,
				chars: chunk.chars,
				seconds: duration,
				estimatedCredits: estimated ?? 0,
				actualCredits: result.characterCost,
				requestId: result.requestId,
				cached: false,
			});
			return {chunk, hit: stored, cached: false};
		} catch (err) {
			failure ??= err;
			throw err;
		}
	};

	const settled = await Promise.allSettled(chunks.map(run));
	if (failure !== null) {
		const done = settled.filter(
			(s) => s.status === 'fulfilled' && s.value,
		).length;
		const message =
			failure instanceof Error ? failure.message : String(failure);
		throw new Error(
			`${message}\n${done}/${chunks.length} chunks are cached; re-running resumes from the cache without paying again.`,
		);
	}

	return settled.map((s) => (s as PromiseFulfilledResult<ChunkResult>).value);
};

// One short request per (speaker, language, model, voice): the first lines of
// that voice, up to sampleChars.
export const buildSamples = (plan: AudioPlan, catalog: Catalog) => {
	const chunks = buildTtsChunks(plan, catalog);
	// One sample per voice (speaker, language, model, voice id), taken from the
	// first chunk that voice appears in. Dialogue chunks hold several voices,
	// so every voice in them gets its own plain-TTS sample to approve.
	const byKey = new Map<
		string,
		{
			voice: VoiceKey;
			lineIds: string[];
			chunk: string;
			chars: number;
			full: boolean;
		}
	>();
	const limit = catalog.policy.sampleChars;
	for (const chunk of chunks) {
		for (const r of chunk.lines) {
			const voice = voiceKeyOf({
				...chunk,
				speaker: r.speaker,
				voiceId: r.voiceId,
				language: r.language,
				model: r.model.id,
			});
			const entry = byKey.get(voice.key) ?? {
				voice,
				lineIds: [],
				chunk: chunk.fingerprint,
				chars: 0,
				full: false,
			};
			byKey.set(voice.key, entry);
			if (entry.chunk !== chunk.fingerprint || entry.full) {
				continue;
			}

			if (entry.chars > 0 && entry.chars + r.spoken.length > limit) {
				entry.full = true;
				continue;
			}

			entry.lineIds.push(r.line.id);
			entry.chars += r.spoken.length + 1;
		}
	}

	return [...byKey.values()].map(({voice, lineIds}) => {
		const subPlan: AudioPlan = {
			...plan,
			lines: plan.lines.filter((l) => lineIds.includes(l.id)),
			scenes: null,
		};
		const [chunk] = buildTtsChunks(subPlan, catalog);
		return {voice, chunk};
	});
};

export const approveVoice = (
	cache: AudioCache,
	voice: VoiceKey,
	sampleFingerprint: string,
): Approval => {
	if (!cache.get('tts', sampleFingerprint)) {
		throw new Error(
			`No cached sample ${sampleFingerprint.slice(0, 12)} for ${voice.speaker}/${voice.language}; run sample first and listen to it.`,
		);
	}

	const approval: Approval = {
		...voice,
		sampleFingerprint,
		approvedAt: new Date().toISOString(),
	};
	writeJsonAtomic(
		path.join(approvalsDir(cache), `${voice.key}.json`),
		approval,
	);
	return approval;
};

export const missingApprovals = (chunks: TtsChunk[], cache: AudioCache) => {
	const approvals = readApprovals(cache);
	const missing = new Map<string, VoiceKey>();
	for (const chunk of chunks) {
		if (cache.get(chunk.cacheKind, chunk.fingerprint)) {
			continue;
		}

		for (const r of chunk.lines) {
			const voice = voiceKeyOf({
				...chunk,
				speaker: r.speaker,
				voiceId: r.voiceId,
				language: r.language,
				model: r.model.id,
			});
			if (!approvals.has(voice.key)) {
				missing.set(voice.key, voice);
			}
		}
	}

	return [...missing.values()];
};
