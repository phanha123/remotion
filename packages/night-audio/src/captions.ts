import type {Catalog} from './catalog';
import {displayWidth} from './normalize';

// Same shape as @remotion/captions `Caption` (kept structural so the engine
// does not need the built package at runtime).
export type Caption = {
	text: string;
	startMs: number;
	endMs: number;
	timestampMs: number | null;
	confidence: number | null;
};

export type CaptionInput = {
	text: string;
	language: string;
	// spoken start/end of the line in scene time (ms)
	startMs: number;
	endMs: number;
};

export type CaptionOptions = {
	sceneEndMs: number;
	// Split lines that exceed two caption lines into several captions.
	paginate: boolean;
};

const splitPoints = (text: string) => {
	// Prefer sentence/clause punctuation, then spaces.
	const points: {index: number; weight: number}[] = [];
	for (let i = 1; i < text.length; i++) {
		const prev = text[i - 1];
		if (/[.!?。！？…]/u.test(prev)) {
			points.push({index: i, weight: 3});
		} else if (/[,;:，、；：]/u.test(prev)) {
			points.push({index: i, weight: 2});
		} else if (text[i] === ' ') {
			points.push({index: i, weight: 1});
		}
	}

	return points;
};

// Break `text` into pages no wider than `maxWidth`, cutting at the strongest
// boundary closest to the middle of each over-long piece.
export const paginate = (text: string, maxWidth: number): string[] => {
	// Author-folded captions (two lines joined with a newline) are kept as written.
	if (
		displayWidth(text) <= maxWidth ||
		(text.includes('\n') && text.split('\n').length <= 2)
	) {
		return [text];
	}

	const points = splitPoints(text);
	const middle = text.length / 2;
	const best = points.sort(
		(a, b) =>
			b.weight - a.weight ||
			Math.abs(a.index - middle) - Math.abs(b.index - middle),
	)[0];
	// No boundary (e.g. unpunctuated CJK): cut by width.
	let cut = best?.index ?? Math.ceil(text.length / 2);
	if (
		best &&
		(best.index < text.length * 0.2 || best.index > text.length * 0.8)
	) {
		const near = points
			.filter(
				(p) => p.index >= text.length * 0.2 && p.index <= text.length * 0.8,
			)
			.sort(
				(a, b) => Math.abs(a.index - middle) - Math.abs(b.index - middle),
			)[0];
		cut = near?.index ?? Math.ceil(text.length / 2);
	}

	const left = text.slice(0, cut).trim();
	const right = text.slice(cut).trim();
	if (!left || !right) {
		return [text];
	}

	return [...paginate(left, maxWidth), ...paginate(right, maxWidth)];
};

// Fold a caption into at most two lines no wider than `maxWidth`, breaking
// at the boundary closest to the middle: clause punctuation first, then
// spaces, then (unspaced CJK) any character. Returns the text unchanged if it
// already fits on one line.
export const foldCaption = (text: string, maxWidth: number): string => {
	if (text.includes('\n') || displayWidth(text) <= maxWidth) {
		return text;
	}

	const chars = [...text];
	const total = displayWidth(text);
	let best: {index: number; score: number} | null = null;
	let width = 0;
	for (let i = 1; i < chars.length; i++) {
		width += displayWidth(chars[i - 1]);
		const prev = chars[i - 1];
		const weight = /[.!?。！？…,;:，、；：]/u.test(prev)
			? 0
			: chars[i] === ' '
				? 1
				: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(prev)
					? 2
					: null;
		if (weight === null) {
			continue;
		}

		const leftWidth = width;
		const rightWidth = total - width;
		if (leftWidth > maxWidth || rightWidth > maxWidth) {
			continue;
		}

		// balanced lines matter more than the kind of boundary
		const score = Math.abs(leftWidth - rightWidth) + weight * 10;
		if (!best || score < best.score) {
			best = {index: i, score};
		}
	}

	if (!best) {
		return text;
	}

	const left = chars.slice(0, best.index).join('').trimEnd();
	const right = chars.slice(best.index).join('').trimStart();
	return `${left}\n${right}`;
};

export type CaptionReport = {
	captions: Caption[];
	warnings: string[];
};

// One caption per line (or per page when paginating). Ported timing rule from
// TaySonKhoiTruyen/prepare-narration.ts, with per-language limits:
//   start = spokenStart + startOffset
//   end   = min(nextStart, max(start + minDuration, spokenEnd + endHold))
export const buildCaptions = (
	lines: CaptionInput[],
	catalog: Catalog,
	options: CaptionOptions,
): CaptionReport => {
	const policy = catalog.policy.captions;
	const warnings: string[] = [];
	const pieces: (CaptionInput & {page: string})[] = [];
	for (const line of lines) {
		const profile = catalog.language(line.language);
		const pages = options.paginate
			? paginate(
					line.text,
					profile.captionMaxLineWidth * policy.maxLinesPerCaption,
				)
			: [line.text];
		const total = pages.reduce((n, p) => n + [...p].length, 0);
		let cursor = line.startMs;
		for (const page of pages) {
			const share = [...page].length / total;
			const span = (line.endMs - line.startMs) * share;
			pieces.push({...line, page, startMs: cursor, endMs: cursor + span});
			cursor += span;
		}
	}

	const captions: Caption[] = [];
	pieces.forEach((piece, i) => {
		const profile = catalog.language(piece.language);
		const {length} = [...piece.page];
		const minMs = Math.max(
			profile.captionMinMs,
			(length / profile.captionMaxCps) * 1000,
		);
		const previousEnd = captions.at(-1)?.endMs ?? 0;
		const startMs = Math.max(
			previousEnd,
			0,
			Math.round(piece.startMs + policy.startOffsetMs),
		);
		const nextStart =
			i + 1 < pieces.length
				? Math.round(pieces[i + 1].startMs + policy.startOffsetMs)
				: options.sceneEndMs;
		const endMs = Math.min(
			Math.max(nextStart, startMs + 1),
			options.sceneEndMs,
			Math.round(Math.max(startMs + minMs, piece.endMs + policy.endHoldMs)),
		);
		const seconds = (endMs - startMs) / 1000;
		const cps = length / Math.max(seconds, 0.001);
		if (cps > profile.captionMaxCps * 1.25) {
			warnings.push(
				`"${piece.page.slice(0, 24)}…" shows ${cps.toFixed(1)} chars/s (${piece.language} limit ${profile.captionMaxCps})`,
			);
		}

		// Author-folded captions are checked line by line; others as a whole.
		const folded = piece.page.includes('\n');
		const width = folded
			? Math.max(...piece.page.split('\n').map(displayWidth))
			: displayWidth(piece.page);
		const allowed = folded
			? profile.captionMaxLineWidth
			: profile.captionMaxLineWidth * policy.maxLinesPerCaption;
		if (width > allowed) {
			warnings.push(
				`"${piece.page.slice(0, 24)}…" is ${width} columns wide (${piece.language} max ${allowed})`,
			);
		}

		captions.push({
			text: policy.fold
				? foldCaption(piece.page, profile.captionMaxLineWidth)
				: piece.page,
			startMs,
			endMs,
			timestampMs: null,
			confidence: null,
		});
	});

	return {captions, warnings};
};
