import {randomUUID} from 'node:crypto';
import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	writeFileSync,
} from 'node:fs';
import path from 'node:path';
import {redact} from './env';
import {sha256} from './fingerprint';

export type CacheKind =
	| 'tts'
	| 'dialogue'
	| 'sfx'
	| 'music'
	| 'ambience'
	| 'stt';

export type CharacterAlignment = {
	characters: string[];
	character_start_times_seconds: number[];
	character_end_times_seconds: number[];
};

export type CacheMeta = {
	schema: 1;
	kind: CacheKind;
	fingerprint: string;
	audioSha256: string | null;
	ext: string | null;
	createdAt: string;
	model: string;
	requestId: string | null;
	characterCost: number | null;
	durationSeconds: number | null;
	// The sanitized request that produced the entry (text, voice, settings).
	request: unknown;
	alignment: CharacterAlignment | null;
	// Free-form extras (voice_segments, transcript words, tags...).
	extra: Record<string, unknown> | null;
};

export type CacheHit = {meta: CacheMeta; audioPath: string | null};

const writeAtomic = (file: string, data: string | Uint8Array) => {
	mkdirSync(path.dirname(file), {recursive: true});
	const temporary = `${file}.${randomUUID()}.tmp`;
	writeFileSync(temporary, data);
	renameSync(temporary, file);
};

export const createCache = (dir: string) => {
	const metaPath = (kind: CacheKind, fp: string) =>
		path.join(dir, kind, `${fp}.json`);

	// A partial download, a hand-edited file or a mismatched sidecar is never a
	// hit: the audio hash must match the sidecar.
	const get = (kind: CacheKind, fp: string): CacheHit | null => {
		const file = metaPath(kind, fp);
		if (!existsSync(file)) {
			return null;
		}

		try {
			const meta = JSON.parse(readFileSync(file, 'utf8')) as CacheMeta;
			if (meta.schema !== 1 || meta.fingerprint !== fp || meta.kind !== kind) {
				return null;
			}

			if (meta.ext === null) {
				return {meta, audioPath: null};
			}

			const audioPath = path.join(dir, kind, `${fp}.${meta.ext}`);
			if (
				!existsSync(audioPath) ||
				sha256(new Uint8Array(readFileSync(audioPath))) !== meta.audioSha256
			) {
				return null;
			}

			return {meta, audioPath};
		} catch {
			return null;
		}
	};

	const put = (
		meta: Omit<CacheMeta, 'schema' | 'audioSha256' | 'createdAt'> & {
			createdAt?: string;
		},
		audio: Uint8Array | null,
	): CacheHit => {
		const full: CacheMeta = {
			schema: 1,
			...meta,
			createdAt: meta.createdAt ?? new Date().toISOString(),
			audioSha256: audio === null ? null : sha256(audio),
			ext: audio === null ? null : meta.ext,
		};
		if (audio !== null && full.ext === null) {
			throw new Error('Cache entry with audio needs an extension.');
		}

		let audioPath: string | null = null;
		if (audio !== null) {
			audioPath = path.join(dir, meta.kind, `${meta.fingerprint}.${full.ext}`);
			writeAtomic(audioPath, audio);
		}

		// Sidecar last: an interrupted write leaves no valid entry.
		writeAtomic(
			metaPath(meta.kind, meta.fingerprint),
			redact(JSON.stringify(full, null, 1)) + '\n',
		);
		return {meta: full, audioPath};
	};

	const list = (kind: CacheKind): string[] => {
		const folder = path.join(dir, kind);
		if (!existsSync(folder)) {
			return [];
		}

		return readdirSync(folder)
			.filter((f) => /^[0-9a-f]{64}\.json$/.test(f))
			.map((f) => f.slice(0, 64));
	};

	return {dir, get, put, list};
};

export type AudioCache = ReturnType<typeof createCache>;
