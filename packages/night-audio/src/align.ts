import type {CharacterAlignment} from './cache';
import type {TtsChunk} from './tts-request';

// Turns the character alignment of a `with-timestamps` response into per-line
// and per-word timings. Times are seconds inside the chunk's raw audio.

export type Unit = {text: string; start: number; end: number};

export type AlignedLine = {
	id: string;
	language: string;
	start: number;
	end: number;
	// Words (Intl.Segmenter, language-aware; CJK yields words/characters).
	units: Unit[];
	// Share of the line's letters/digits that were found in the alignment.
	coverage: number;
	// Text actually spoken (no tag), for QA and lip-sync.
	spoken: string;
};

const GLYPH = /[\p{L}\p{N}]/u;
const fold = (s: string) => s.normalize('NFC').toLowerCase();

export const validateAlignment = (
	alignment: unknown,
	durationSeconds: number | null,
): CharacterAlignment => {
	const a = alignment as CharacterAlignment;
	if (
		!a ||
		!Array.isArray(a.characters) ||
		!Array.isArray(a.character_start_times_seconds) ||
		!Array.isArray(a.character_end_times_seconds)
	) {
		throw new Error('Alignment is missing characters/start/end arrays.');
	}

	const n = a.characters.length;
	if (
		a.character_start_times_seconds.length !== n ||
		a.character_end_times_seconds.length !== n
	) {
		throw new Error('Alignment arrays have different lengths.');
	}

	let previous = -Infinity;
	for (let i = 0; i < n; i++) {
		const s = a.character_start_times_seconds[i];
		const e = a.character_end_times_seconds[i];
		if (
			!Number.isFinite(s) ||
			!Number.isFinite(e) ||
			s > e + 1e-6 ||
			s < previous - 1e-6
		) {
			throw new Error(`Alignment is not monotonic at character ${i}.`);
		}

		if (durationSeconds !== null && e > durationSeconds + 0.25) {
			throw new Error(
				`Alignment ends at ${e.toFixed(2)}s, past the audio (${durationSeconds.toFixed(2)}s).`,
			);
		}

		previous = s;
	}

	return a;
};

// Map every index of `sent` to an alignment index. Exact when the alignment
// reproduces the sent text; otherwise letters/digits are matched in order with
// re-synchronisation, which tolerates server-side normalization (numbers,
// quotes, whitespace).
export const mapCharacters = (sent: string, alignment: CharacterAlignment) => {
	const map = new Array<number | null>(sent.length).fill(null);
	const chars = alignment.characters;
	if (chars.join('') === sent && chars.every((c) => c.length === 1)) {
		for (let i = 0; i < sent.length; i++) {
			map[i] = i;
		}

		return map;
	}

	// Alignment entries can hold more than one UTF-16 unit; index by entry.
	const glyphs: {index: number; ch: string}[] = [];
	chars.forEach((c, index) => {
		for (const ch of c) {
			if (GLYPH.test(ch)) {
				glyphs.push({index, ch: fold(ch)});
			}
		}
	});
	const WINDOW = 40;
	let g = 0;
	for (let i = 0; i < sent.length; i++) {
		const ch = sent[i];
		if (!GLYPH.test(ch)) {
			continue;
		}

		const target = fold(ch);
		for (let k = g; k < Math.min(glyphs.length, g + WINDOW); k++) {
			if (glyphs[k].ch === target) {
				map[i] = glyphs[k].index;
				g = k + 1;
				break;
			}
		}
	}

	return map;
};

const segmentWords = (text: string, language: string) => {
	let segmenter: Intl.Segmenter;
	try {
		segmenter = new Intl.Segmenter(language, {granularity: 'word'});
	} catch {
		segmenter = new Intl.Segmenter(undefined, {granularity: 'word'});
	}

	return [...segmenter.segment(text)]
		.filter((s) => s.isWordLike)
		.map((s) => ({text: s.segment, index: s.index}));
};

export const alignChunk = (
	chunk: TtsChunk,
	alignment: CharacterAlignment,
): AlignedLine[] => {
	const sent = chunk.alignText;
	const map = mapCharacters(sent, alignment);
	const starts = alignment.character_start_times_seconds;
	const ends = alignment.character_end_times_seconds;
	const timeOf = (from: number, to: number) => {
		let start = Infinity;
		let end = -Infinity;
		let total = 0;
		let found = 0;
		for (let i = from; i < to; i++) {
			if (!GLYPH.test(sent[i])) {
				continue;
			}

			total++;
			const j = map[i];
			if (j !== null) {
				found++;
				start = Math.min(start, starts[j]);
				end = Math.max(end, ends[j]);
			}
		}

		return {start, end, total, found};
	};

	return chunk.lineSpans.map((span, lineIndex) => {
		const spoken = sent.slice(span.textStart, span.end);
		const line = timeOf(span.textStart, span.end);
		if (line.found === 0) {
			throw new Error(
				`Line ${span.id}: none of its characters appear in the alignment; the audio does not match the text.`,
			);
		}

		const {language} = chunk.lines[lineIndex];
		const raw = segmentWords(spoken, language).map((w) => {
			const t = timeOf(
				span.textStart + w.index,
				span.textStart + w.index + w.text.length,
			);
			return {text: w.text, start: t.start, end: t.end, found: t.found > 0};
		});
		// Fill words whose letters were not found from their neighbours.
		const units: Unit[] = raw.map((w, i) => {
			if (w.found) {
				return {text: w.text, start: w.start, end: w.end};
			}

			const before = raw
				.slice(0, i)
				.reverse()
				.find((x) => x.found);
			const after = raw.slice(i + 1).find((x) => x.found);
			const start = before ? before.end : line.start;
			const end = after ? after.start : line.end;
			return {text: w.text, start, end: Math.max(start, end)};
		});
		return {
			id: span.id,
			language,
			start: line.start,
			end: line.end,
			units,
			coverage: line.total === 0 ? 1 : line.found / line.total,
			spoken,
		};
	});
};
