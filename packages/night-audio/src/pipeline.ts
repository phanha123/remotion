import path from 'node:path';
import {type AlignedLine, alignChunk, validateAlignment} from './align';
import type {AudioCache} from './cache';
import type {Catalog} from './catalog';
import {
	planScene,
	probeDuration,
	renderScene,
	type SceneLine,
	type Tools,
} from './conform';
import {canonicalJson, sha256} from './fingerprint';
import {
	buildNarration,
	type Narration,
	type SceneInput,
	writeJsonAtomic,
} from './narration';
import type {AudioPlan} from './plan';
import {
	alignmentQa,
	compareTranscript,
	type Issue,
	languageMatches,
} from './qa';
import type {Transcript} from './stt';
import {buildTtsChunks, type TtsChunk} from './tts-request';

export type AlignedChunk = {
	chunk: TtsChunk;
	audioPath: string;
	duration: number;
	lines: AlignedLine[];
};

// Everything below runs offline on cached audio: no request, no credits.
export const alignFromCache = (
	plan: AudioPlan,
	catalog: Catalog,
	cache: AudioCache,
	tools: Tools | null,
): AlignedChunk[] => {
	const chunks = buildTtsChunks(plan, catalog);
	const missing = chunks.filter((c) => !cache.get(c.cacheKind, c.fingerprint));
	if (missing.length > 0) {
		throw new Error(
			`${missing.length}/${chunks.length} chunks are not generated yet (${missing
				.map((c) => `${c.scene}/${c.speaker}/${c.language}`)
				.join(', ')}). Run estimate, then generate with approval.`,
		);
	}

	return chunks.map((chunk) => {
		const hit = cache.get(chunk.cacheKind, chunk.fingerprint);
		if (!hit?.audioPath || !hit.meta.alignment) {
			throw new Error(
				`Cache entry ${chunk.fingerprint.slice(0, 12)} has no audio/alignment.`,
			);
		}

		const duration =
			tools === null
				? (hit.meta.durationSeconds ??
					hit.meta.alignment.character_end_times_seconds.at(-1) ??
					0)
				: probeDuration(hit.audioPath, tools.ffprobe);
		const alignment = validateAlignment(hit.meta.alignment, duration);
		return {
			chunk,
			audioPath: hit.audioPath,
			duration,
			lines: alignChunk(chunk, alignment),
		};
	});
};

// Explicit plan.scenes (with silent cards) or the order lines appear in.
export const sceneOrder = (plan: AudioPlan) =>
	plan.scenes ??
	[...new Set(plan.lines.map((l) => l.scene))].map((id) => ({
		id,
		mode: 'tts' as const,
		frames: null,
		tailFrames: null,
	}));

export const buildEpisode = ({
	plan,
	catalog,
	cache,
	outDir,
	tools,
	paginate,
}: {
	plan: AudioPlan;
	catalog: Catalog;
	cache: AudioCache;
	outDir: string;
	tools: Tools;
	paginate: boolean;
}): {
	narration: Narration;
	narrationPath: string;
	warnings: string[];
	issues: Issue[];
} => {
	const aligned = alignFromCache(plan, catalog, cache, tools);
	const byLine = new Map<string, {entry: SceneLine; caption: string}>();
	aligned.forEach((a, chunkIndex) => {
		a.lines.forEach((line, lineIndex) => {
			byLine.set(line.id, {
				entry: {
					line,
					// per line: dialogue chunks hold several speakers
					speaker: a.chunk.lines[lineIndex].speaker,
					source: a.audioPath,
					sourceDuration: a.duration,
					chunkIndex,
					lineIndex,
				},
				caption: a.chunk.lines[lineIndex].caption,
			});
		});
	});

	const {policy} = catalog;
	const {fps, leadFrames, tailFrames} = policy.timeline;
	const release = sha256(
		canonicalJson({
			chunks: aligned.map((a) => a.chunk.fingerprint),
			conform: policy.conform,
			captions: policy.captions,
			timeline: policy.timeline,
			captionsText: plan.lines.map((l) => l.text),
			paginate,
		}),
	).slice(0, 16);

	const scenes: SceneInput[] = sceneOrder(plan).map((planned): SceneInput => {
		const {id} = planned;
		if (planned.frames !== null) {
			return {id, kind: 'silent', frames: planned.frames};
		}

		const lines = plan.lines
			.filter((l) => l.scene === id)
			.map((l) => byLine.get(l.id))
			.filter((x): x is {entry: SceneLine; caption: string} => Boolean(x));
		const scenePlan = planScene(
			lines.map((l) => l.entry),
			policy.conform,
			null,
		);
		const voiceFile = `voice/${release}/${id}.mp3`;
		const output = path.join(outDir, voiceFile);
		const voiceSeconds = renderScene(scenePlan, policy.conform, output, tools);
		return {
			id,
			kind: 'voice',
			voiceFile,
			voiceSeconds,
			tailFrames: planned.tailFrames,
			plan: scenePlan,
			lines: lines.map((l) => ({
				aligned: l.entry.line,
				caption: l.caption,
				speaker: l.entry.speaker,
			})),
		};
	});

	const {narration, warnings} = buildNarration({
		scenes,
		fps,
		leadFrames,
		tailFrames,
		release,
		catalog,
		paginate,
	});
	const narrationPath = path.join(outDir, 'narration.json');
	writeJsonAtomic(narrationPath, narration);
	const issues = alignmentQa(
		aligned.flatMap((a) => a.lines),
		catalog,
	);
	return {narration, narrationPath, warnings, issues};
};

// Compare an STT transcript of one chunk with its script, line by line. STT
// words are assigned to the line whose aligned time window contains them.
export const compareChunk = (
	a: AlignedChunk,
	transcript: Transcript,
	catalog: Catalog,
) => {
	const issues: Issue[] = [];
	const lang = a.chunk.language;
	const matches = languageMatches(lang, transcript.languageCode, catalog);
	if (matches === false) {
		issues.push({
			lineId: a.chunk.lineIds[0],
			kind: 'wrong-language',
			detail: `STT heard "${transcript.languageCode}", expected ${lang}`,
			at: null,
		});
	}

	const results = a.lines.map((line, i) => {
		const from = i === 0 ? -Infinity : (a.lines[i - 1].end + line.start) / 2;
		const to =
			i + 1 < a.lines.length ? (line.end + a.lines[i + 1].start) / 2 : Infinity;
		const words = transcript.words.filter((w) => {
			const t = w.start ?? w.end;
			return t !== null && t >= from && t < to;
		});
		return compareTranscript({
			lineId: line.id,
			script: line.spoken,
			language: lang,
			words,
			catalog,
		});
	});
	return {results, issues: [...issues, ...results.flatMap((r) => r.issues)]};
};

export const defaultOutDir = (repoRoot: string, episode: string) =>
	path.join(repoRoot, 'out', episode, 'public', episode);
