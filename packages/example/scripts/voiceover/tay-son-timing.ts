import type {StoryCut} from '../../src/TaySon/narration';
import {fps} from '../../src/TaySon/story';

export type CharacterAlignment = {
	characters: string[];
	character_start_times_seconds: number[];
	character_end_times_seconds: number[];
};

type Take = {
	id: string;
	durationSeconds: number;
	alignment: CharacterAlignment | null;
};

export const taySonTiming = (cut: StoryCut, audio: Take[]) => {
	let cursor = 0;
	const scenes = Object.entries(cut).flatMap(([id, {frames, captions}]) => {
		const fromFrame = cursor;
		if (captions.length === 0) {
			cursor += frames;
			return [];
		}

		const take = audio.find((item) => item.id === id);
		if (!take) throw new Error(`Missing raw take for ${id}.`);
		const leadMs = Math.round(captions[0].startMs);
		const tailMs = Math.max(
			360,
			Math.round((frames * 1000) / fps - captions.at(-1)!.endMs),
		);
		const rawMs = Math.ceil(take.durationSeconds * 1000);
		// Keep the performance at its recorded speed. Only keep extra room in
		// a draft slot if it won't leave a disproportionately long silent hold.
		const speechAndHold = Math.ceil(((leadMs + rawMs + tailMs) * fps) / 1000);
		const durationFrames = Math.max(
			speechAndHold,
			Math.min(frames, speechAndHold + Math.round(fps * 0.7)),
		);
		cursor += durationFrames;

		const lines = captions.map(({text}) => text.replaceAll('\n', ' '));
		const utterance = lines.join(' ');
		const alignment = take.alignment;
		const matching =
			alignment &&
			Array.isArray(alignment.characters) &&
			alignment.characters.join('') === utterance;
		let character = 0;
		let lastEnd = 0;
		const marks = matching
			? lines.map((line) => {
					const length = [...line].length;
					const starts = alignment.character_start_times_seconds;
					const ends = alignment.character_end_times_seconds;
					const firstWord = line.search(/[\p{L}\p{N}]/u);
					const start = starts?.[character + Math.max(0, firstWord)];
					const end = ends?.[character + length - 1];
					character += length + 1;
					if (
						!Number.isFinite(start) ||
						!Number.isFinite(end) ||
						start < 0 ||
						end <= Math.max(start, lastEnd) ||
						end * 1000 > rawMs + 250
					)
						return null;
					lastEnd = end;
					return {startMs: start * 1000, endMs: Math.min(end * 1000, rawMs)};
				})
			: [];
		const hasMarks =
			marks.length === captions.length && marks.every((mark) => mark !== null);
		let previousEnd = 0;
		const fitted = captions.map((caption, i) => {
			// A timed endpoint can occasionally omit alignment. Keep the paid
			// take rather than re-requesting it; mark the estimated cue timings.
			const draftSpan = captions.at(-1)!.endMs - leadMs;
			const begin = marks[i]?.startMs;
			const end = marks[i]?.endMs;
			const next = marks[i + 1]?.startMs;
			const startMs = Math.max(
				previousEnd,
				Math.round(
					leadMs +
						(hasMarks && begin !== undefined
							? Math.max(0, begin - 45)
							: ((caption.startMs - leadMs) / draftSpan) * rawMs),
				),
			);
			const endMs = Math.min(
				Math.floor((durationFrames * 1000) / fps),
				Math.round(
					leadMs +
						(hasMarks && end !== undefined
							? Math.min(
									end + 170,
									next === undefined ? rawMs + 200 : next - 45,
								)
							: ((caption.endMs - leadMs) / draftSpan) * rawMs),
				),
			);
			if (endMs <= startMs)
				throw new Error(`Invalid cue timing for ${id}, line ${i + 1}.`);
			previousEnd = endMs;
			return {...caption, startMs, endMs};
		});
		return [
			{
				id,
				fromFrame,
				durationFrames,
				leadMs,
				captions: fitted,
				timedBy: hasMarks ? 'elevenlabs' : 'estimate',
			},
		];
	});
	return {scenes, durationFrames: cursor};
};
