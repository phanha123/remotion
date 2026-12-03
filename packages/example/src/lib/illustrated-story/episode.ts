// Episode skeleton shared by illustrated films: script with a shot list,
// narration schema, draft timeline and a scene clock that knows which planned
// shot is on screen. Distilled from the Tây Sơn chapters 02–04, where the
// same ~1,300 lines were copied into every episode folder. New episodes
// import this instead of copying a previous chapter; old chapters keep their
// own copies and are not affected.
import type {Caption} from '@remotion/captions';
import {useCurrentFrame} from 'remotion';
import {z} from 'zod';

export type Cue = Caption & {timestampMs: null; confidence: null};

/** One planned camera setup: `lens` is "<set>.<view>", `picture` says shot
 * size, angle and what changes; `first`/`last` are cue indexes in the beat. */
export type Shot<Lens extends string = string> = {
	lens: Lens;
	picture: string;
	first: number;
	last: number;
};

export type Beat<Lens extends string = string> = {
	name: string;
	frames: number;
	captions: Cue[];
	shots: Shot<Lens>[];
	tail: number;
};

export type Pacing = {
	fps: number;
	/** Frames before the first line of a beat. */
	leadFrames: number;
	/** Longest subtitle line before it is folded into two. */
	maxLine: number;
	/** Shortest time a cue stays on screen, in seconds. */
	minSeconds: number;
	/** Draft reading speed used until a recording replaces it. */
	charsPerSecond: number;
	wordsPerSecond: number;
	/** Frames held after the last line of a beat. */
	tail: number;
};

/** Pacing measured on the voiced Tây Sơn chapters (Northern male narrator). */
export const narratedPacing: Pacing = {
	fps: 24,
	leadFrames: 8,
	maxLine: 53,
	minSeconds: 1.5,
	charsPerSecond: 17.8,
	wordsPerSecond: 4,
	tail: 12,
};

export const spokenText = (text: string) => text.replace(/\s*[|\n]\s*/gu, ' ');

export const createScript = <Lens extends string>(pacing: Pacing) => {
	const {fps} = pacing;
	type Group = {lens: Lens; picture: string; lines: string[]};
	const fold = (lens: string, line: string) => {
		const text = line.replaceAll('|', '\n');
		if (text.includes('\n') || text.length <= pacing.maxLine) return text;
		const cut = [...text.matchAll(/ /gu)]
			.map(({index}) => index)
			.filter(
				(i) => i <= pacing.maxLine && text.length - i - 1 <= pacing.maxLine,
			)
			.sort(
				(a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2),
			)[0];
		if (cut === undefined)
			throw new Error(`Câu quá dài để ngắt hai dòng tại ${lens}: ${line}`);
		return `${text.slice(0, cut)}\n${text.slice(cut + 1)}`;
	};
	const shot = (lens: Lens, picture: string, ...lines: string[]): Group => {
		if (lines.length === 0)
			throw new Error(`Góc ${lens} cần ít nhất một câu kể.`);
		return {lens, picture, lines};
	};
	const beat = (
		name: string,
		groups: Group[],
		tail = pacing.tail,
	): Beat<Lens> => {
		const captions: Cue[] = [];
		let cursor = pacing.leadFrames;
		const shots = groups.map(({lens, picture, lines}): Shot<Lens> => {
			const first = captions.length;
			for (const line of lines) {
				const text = fold(lens, line);
				const phrase = spokenText(text);
				const start = cursor;
				cursor += Math.ceil(
					fps *
						Math.max(
							pacing.minSeconds,
							phrase.length / pacing.charsPerSecond,
							phrase.split(/\s+/u).length / pacing.wordsPerSecond + 0.2,
						),
				);
				captions.push({
					text,
					startMs: (start * 1000) / fps,
					endMs: (cursor * 1000) / fps,
					timestampMs: null,
					confidence: null,
				});
			}
			return {lens, picture, first, last: captions.length - 1};
		});
		return {name, frames: cursor + tail, captions, shots, tail};
	};
	const card = (name: string, seconds: number): Beat<Lens> => ({
		name,
		frames: Math.round(seconds * fps),
		captions: [],
		shots: [],
		tail: 0,
	});
	return {shot, beat, card};
};

export type Scene<Id extends string = string> = {
	id: Id;
	fromFrame: number;
	durationFrames: number;
	captions: Cue[];
	voice: {file: string; from: number; frames: number} | null;
	// Optional, written by the night-audio engine; absent in older recordings.
	language?: string;
	lines?: {id: string; speaker: string; startMs: number; endMs: number}[];
	words?: {text: string; speaker: string; startMs: number; endMs: number}[];
	/** Lip-sync keyframes per speaker, for motion.ts#talkSynced. */
	mouth?: Record<string, {ms: number; open: number}[]>;
};

/** Narration schema, draft cut and cue helpers for one story. */
export const createTimeline = <Id extends string>(
	story: Record<Id, Beat>,
	fps: number,
) => {
	const sceneIds = Object.keys(story) as Id[];
	const frameAt = (timeMs: number) => Math.ceil((timeMs * fps) / 1000 - 1e-8);
	const frame = z.number().int().nonnegative();
	const duration = z.number().int().positive();
	const ms = z.number().finite().nonnegative();
	const sceneSchema = z.object({
		id: z.custom<Id>(
			(id) => typeof id === 'string' && Object.hasOwn(story, id),
		),
		fromFrame: frame,
		durationFrames: duration,
		captions: z.array(
			z.object({
				text: z.string(),
				startMs: ms,
				endMs: ms,
				timestampMs: z.null(),
				confidence: z.null(),
			}),
		),
		voice: z
			.object({file: z.string(), from: frame, frames: duration})
			.nullable(),
		// Optional engine extras (kept instead of stripped; older files omit them).
		language: z.string().optional(),
		lines: z
			.array(
				z.object({id: z.string(), speaker: z.string(), startMs: ms, endMs: ms}),
			)
			.optional(),
		words: z
			.array(
				z.object({
					text: z.string(),
					speaker: z.string(),
					startMs: ms,
					endMs: ms,
				}),
			)
			.optional(),
		mouth: z
			.record(
				z.string(),
				z.array(z.object({ms, open: z.number().min(0).max(1)})),
			)
			.optional(),
	});
	// A recording is used only when it matches the current script exactly:
	// same scenes in order, same text per cue, voice inside its scene.
	const narrationSchema = z
		.object({
			fps: z.literal(fps),
			release: z.string().regex(/^[0-9a-f]{16}$/u),
			durationFrames: duration,
			scenes: z.array(sceneSchema).length(sceneIds.length),
		})
		.superRefine(({release, scenes, durationFrames}, ctx) => {
			let cursor = 0;
			for (const [index, scene] of scenes.entries()) {
				const issue = (message: string, ...fields: (number | string)[]) =>
					ctx.addIssue({
						code: 'custom',
						message,
						path: ['scenes', index, ...fields],
					});
				const expected = story[scene.id as Id];
				if (
					!expected ||
					scene.id !== sceneIds[index] ||
					scene.fromFrame !== cursor
				) {
					issue('Sai thứ tự hoặc vị trí cảnh.');
					return;
				}
				cursor += scene.durationFrames;
				const {voice, captions} = scene;
				if (expected.captions.length === 0) {
					if (voice || scene.durationFrames !== expected.frames)
						issue('Thẻ phải im tiếng và giữ thời lượng thiết kế.', 'voice');
				} else if (
					!voice ||
					voice.file !== `voice/${release}/${scene.id}.mp3` ||
					voice.from + voice.frames > scene.durationFrames
				) {
					issue('Lời kể không khớp cảnh hoặc đi ngoài cảnh.', 'voice');
				}
				if (captions.length !== expected.captions.length)
					issue('Không khớp số câu.', 'captions');
				let previous = 0;
				for (const [i, cue] of captions.entries()) {
					const start = frameAt(cue.startMs);
					const end = frameAt(cue.endMs);
					if (
						cue.text !== expected.captions[i]?.text ||
						cue.startMs < previous ||
						start >= end ||
						end > scene.durationFrames
					)
						issue('Chữ hoặc căn chỉnh lệch lời kể.', 'captions', i);
					previous = cue.endMs;
				}
			}
			if (cursor !== durationFrames)
				ctx.addIssue({
					code: 'custom',
					message: 'Tổng thời lượng không khớp.',
					path: ['durationFrames'],
				});
		});
	let cursor = 0;
	const draftScenes: Scene<Id>[] = sceneIds.map((id) => {
		const {frames: durationFrames, captions} = story[id];
		const fromFrame = cursor;
		cursor += durationFrames;
		return {id, fromFrame, durationFrames, captions, voice: null};
	});
	const cueFrame = (scene: Scene<Id>, i: number) => {
		const cue = scene.captions[i];
		if (!cue) throw new Error(`${scene.id}: không có câu ${i + 1}.`);
		return frameAt(cue.startMs);
	};
	return {
		sceneIds,
		frameAt,
		narrationSchema,
		draftScenes,
		draftDuration: cursor,
		cueFrame,
	};
};

const smooth = (x: number) => {
	const p = Math.min(1, Math.max(0, x));
	return p * p * (3 - 2 * p);
};

/** Which planned shot is on screen at a scene frame, on the draft or voiced cut. */
export const shotIndexAt = (
	shots: readonly Shot[],
	captions: readonly Cue[],
	frame: number,
	fps: number,
) => {
	let index = 0;
	for (const [i, shot] of shots.entries()) {
		const cue = captions[shot.first];
		if (cue && frame >= Math.ceil((cue.startMs * fps) / 1000 - 1e-8)) index = i;
	}
	return index;
};

/**
 * Scene clock for one scene. `shot`, `set` and `view` come from the shot list,
 * so a scene renders the planned setup for the line being spoken: picture
 * changes follow the script instead of hand-kept timings. `s` is seconds since
 * the shot began, `q(i)` the start of the shot's i-th line, `go(i, d)` eases
 * 0→1 over `d` seconds from that line.
 */
export const useShotClock = <Lens extends string>(
	scene: Scene,
	beat: Beat<Lens>,
	fps: number,
) => {
	const frame = useCurrentFrame();
	const t = frame / fps;
	const len = scene.durationFrames / fps;
	const {shots} = beat;
	const at = (i: number) => {
		const cue = scene.captions[i];
		if (!cue) throw new Error(`${scene.id}: không có câu ${i + 1}.`);
		return Math.ceil((cue.startMs * fps) / 1000 - 1e-8) / fps;
	};
	const index = shotIndexAt(shots, scene.captions, frame, fps);
	const shot = shots[index] ?? null;
	const begin = shot && index > 0 ? at(shot.first) : 0;
	const end = shots[index + 1] ? at(shots[index + 1].first) : len;
	const s = t - begin;
	const q = (i: number) =>
		shot && shot.first + i <= shot.last
			? at(shot.first + i) - begin
			: end - begin;
	const [set, view] = (shot?.lens ?? '.').split('.');
	return {
		frame,
		t,
		len,
		s,
		shot,
		shotIndex: index,
		set,
		view,
		at,
		q,
		p: smooth(s / Math.max(1e-6, end - begin)),
		go: (i: number, seconds: number, offset = 0) =>
			smooth((s - q(i) - offset) / seconds),
	};
};

export type ShotClock = ReturnType<typeof useShotClock>;
