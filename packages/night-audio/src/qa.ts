import type {AlignedLine} from './align';
import type {Catalog} from './catalog';

// Detects misread, missing, extra and repeated speech.
//  - free checks: from the TTS character alignment alone
//  - STT checks: a Scribe transcript compared with the script, per language
//    unit (words, or characters for CJK)

export type Issue = {
	lineId: string;
	kind:
		| 'misread'
		| 'missing'
		| 'extra'
		| 'repeat'
		| 'wrong-language'
		| 'low-coverage'
		| 'long-silence'
		| 'too-fast'
		| 'too-slow';
	detail: string;
	// seconds in the audio checked, when known
	at: number | null;
};

const fold = (s: string) =>
	s
		.normalize('NFKC')
		.toLowerCase()
		.replace(/[’‘`´]/g, "'");

export const tokenize = (
	text: string,
	language: string,
	catalog: Catalog,
): string[] => {
	const clean = fold(text);
	if (catalog.language(language).unit === 'char') {
		return [...clean].filter((c) => /[\p{L}\p{N}]/u.test(c));
	}

	let segmenter: Intl.Segmenter;
	try {
		segmenter = new Intl.Segmenter(language, {granularity: 'word'});
	} catch {
		segmenter = new Intl.Segmenter(undefined, {granularity: 'word'});
	}

	return [...segmenter.segment(clean)]
		.filter((s) => s.isWordLike)
		.map((s) => s.segment.replace(/[^\p{L}\p{N}']/gu, ''))
		.filter(Boolean);
};

export type EditOp =
	| {op: 'equal'; ref: number; hyp: number}
	| {op: 'sub'; ref: number; hyp: number}
	| {op: 'del'; ref: number}
	| {op: 'ins'; hyp: number};

// Same letters without diacritics (Vietnamese tones, accents): a likely
// misreading of that word rather than an unrelated one.
const base = (s: string) =>
	s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
const subCost = (a: string, b: string) =>
	a === b ? 0 : base(a) === base(b) ? 0.6 : 1;

// Levenshtein alignment with backtrace (ref = script, hyp = transcript).
// Near-identical substitutions are cheaper, so a tone error is reported on
// the word that was actually misread.
export const alignTokens = (ref: string[], hyp: string[]): EditOp[] => {
	const n = ref.length;
	const m = hyp.length;
	const d: number[][] = Array.from({length: n + 1}, (_row, r) =>
		Array.from({length: m + 1}, (_col, c) => (r === 0 ? c : c === 0 ? r : 0)),
	);
	for (let r = 1; r <= n; r++) {
		for (let c = 1; c <= m; c++) {
			d[r][c] = Math.min(
				d[r - 1][c] + 1,
				d[r][c - 1] + 1,
				d[r - 1][c - 1] + subCost(ref[r - 1], hyp[c - 1]),
			);
		}
	}

	const ops: EditOp[] = [];
	let i = n;
	let j = m;
	while (i > 0 || j > 0) {
		if (
			i > 0 &&
			j > 0 &&
			Math.abs(d[i][j] - (d[i - 1][j - 1] + subCost(ref[i - 1], hyp[j - 1]))) <
				1e-9
		) {
			ops.push({
				op: ref[i - 1] === hyp[j - 1] ? 'equal' : 'sub',
				ref: i - 1,
				hyp: j - 1,
			});
			i--;
			j--;
		} else if (
			j > 0 &&
			(i === 0 || Math.abs(d[i][j] - (d[i][j - 1] + 1)) < 1e-9)
		) {
			ops.push({op: 'ins', hyp: j - 1});
			j--;
		} else {
			ops.push({op: 'del', ref: i - 1});
			i--;
		}
	}

	return ops.reverse();
};

export type SttWord = {text: string; start: number | null; end: number | null};

export type LineComparison = {
	lineId: string;
	language: string;
	refUnits: number;
	errors: number;
	// kana<->kanji rewrites ignored (Japanese)
	spellingVariants: number;
	errorRate: number;
	passed: boolean;
	issues: Issue[];
};

export const compareTranscript = ({
	lineId,
	script,
	language,
	words,
	catalog,
}: {
	lineId: string;
	script: string;
	language: string;
	words: SttWord[];
	catalog: Catalog;
}): LineComparison => {
	const ref = tokenize(script, language, catalog);
	// Keep a time for every hyp token (CJK words split into characters).
	const hyp: {token: string; at: number | null}[] = [];
	for (const w of words) {
		for (const token of tokenize(w.text, language, catalog)) {
			hyp.push({token, at: w.start});
		}
	}

	const ops = alignTokens(
		ref,
		hyp.map((h) => h.token),
	);
	const issues: Issue[] = [];
	let lastRef = -1;
	const {unit} = catalog.language(language);
	const joiner = unit === 'char' ? '' : ' ';
	// Japanese STT may write すきま as 隙間: kana<->kanji rewrites, and kana
	// dropped/added next to them, are spelling variants, not reading errors.
	const variant = new Set<number>();
	if (catalog.language(language).qaScriptVariants) {
		const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
		const han = /\p{Script=Han}/u;
		ops.forEach((o, k) => {
			if (
				o.op === 'sub' &&
				((kana.test(ref[o.ref]) && han.test(hyp[o.hyp].token)) ||
					(han.test(ref[o.ref]) && kana.test(hyp[o.hyp].token)))
			) {
				variant.add(k);
			}
		});
		for (let grew = true; grew; ) {
			grew = false;
			ops.forEach((o, k) => {
				const token =
					o.op === 'del'
						? ref[o.ref]
						: o.op === 'ins'
							? hyp[o.hyp].token
							: null;
				if (
					token !== null &&
					!variant.has(k) &&
					kana.test(token) &&
					(variant.has(k - 1) || variant.has(k + 1))
				) {
					variant.add(k);
					grew = true;
				}
			});
		}
	}

	for (let k = 0; k < ops.length; k++) {
		const o = ops[k];
		if (o.op === 'equal' || variant.has(k)) {
			if (o.op !== 'ins') {
				lastRef = o.ref;
			}

			continue;
		}

		if (o.op === 'sub') {
			lastRef = o.ref;
			issues.push({
				lineId,
				kind: 'misread',
				detail: `"${ref[o.ref]}" heard as "${hyp[o.hyp].token}"`,
				at: hyp[o.hyp].at,
			});
		} else if (o.op === 'del') {
			lastRef = o.ref;
			issues.push({
				lineId,
				kind: 'missing',
				detail: `"${ref[o.ref]}" not spoken`,
				at: null,
			});
		} else {
			// Group consecutive insertions and check whether they repeat the
			// script just before them (stutter / doubled phrase).
			const run = [o.hyp];
			while (k + 1 < ops.length && ops[k + 1].op === 'ins') {
				run.push((ops[++k] as {op: 'ins'; hyp: number}).hyp);
			}

			// The aligner may pair either copy of a doubled phrase with the
			// script, so compare with the script just before and just after.
			const inserted = run.map((h) => hyp[h].token);
			const same = (xs: string[]) =>
				xs.length === inserted.length && xs.every((t, x) => t === inserted[x]);
			const repeat =
				same(
					ref.slice(Math.max(0, lastRef + 1 - inserted.length), lastRef + 1),
				) || same(ref.slice(lastRef + 1, lastRef + 1 + inserted.length));
			issues.push({
				lineId,
				kind: repeat ? 'repeat' : 'extra',
				detail: repeat
					? `"${inserted.join(joiner)}" repeated`
					: `"${inserted.join(joiner)}" not in the script`,
				at: hyp[run[0]].at,
			});
		}
	}

	const errors = ops.filter(
		(o, k) => o.op !== 'equal' && !variant.has(k),
	).length;
	const errorRate =
		ref.length === 0 ? (hyp.length > 0 ? 1 : 0) : errors / ref.length;
	return {
		lineId,
		language,
		refUnits: ref.length,
		errors,
		spellingVariants: variant.size,
		errorRate,
		passed: errorRate <= catalog.language(language).qaMaxErrorRate,
		issues,
	};
};

// Checks that need no extra request: alignment coverage, internal silences,
// and speaking rate relative to the other lines of the same language.
export const alignmentQa = (
	lines: AlignedLine[],
	catalog: Catalog,
): Issue[] => {
	const {qa} = catalog.policy;
	const issues: Issue[] = [];
	const rates = new Map<string, number[]>();
	const rateOf = (l: AlignedLine) => {
		const seconds = Math.max(l.end - l.start, 0.05);
		return l.units.length / seconds;
	};

	for (const l of lines) {
		rates.set(l.language, [...(rates.get(l.language) ?? []), rateOf(l)]);
	}

	const median = (xs: number[]) => {
		const s = [...xs].sort((a, b) => a - b);
		return s[Math.floor(s.length / 2)];
	};

	for (const l of lines) {
		if (l.coverage < 0.98) {
			issues.push({
				lineId: l.id,
				kind: 'low-coverage',
				detail: `${Math.round(l.coverage * 100)}% of the letters were found in the alignment (possible skip or normalization)`,
				at: l.start,
			});
		}

		for (let i = 1; i < l.units.length; i++) {
			const gap = l.units[i].start - l.units[i - 1].end;
			if (gap > qa.maxInternalSilence) {
				issues.push({
					lineId: l.id,
					kind: 'long-silence',
					detail: `${gap.toFixed(2)}s silence before "${l.units[i].text}" (possible hesitation or skipped words)`,
					at: l.units[i - 1].end,
				});
			}
		}

		const all = rates.get(l.language) ?? [];
		if (all.length >= 3 && l.units.length >= 3) {
			const ratio = rateOf(l) / median(all);
			if (ratio > qa.maxSpeedRatio) {
				issues.push({
					lineId: l.id,
					kind: 'too-fast',
					detail: `${ratio.toFixed(2)}x the median rate`,
					at: l.start,
				});
			} else if (
				ratio < 1 / qa.maxSpeedRatio ||
				rateOf(l) < qa.minUnitsPerSecond
			) {
				issues.push({
					lineId: l.id,
					kind: 'too-slow',
					detail: `${ratio.toFixed(2)}x the median rate`,
					at: l.start,
				});
			}
		}
	}

	return issues;
};

// STT language code (ISO 639-3, e.g. "vie") matches the expected language?
export const languageMatches = (
	expected: string,
	sttCode: string | null,
	catalog: Catalog,
): boolean | null => {
	if (!sttCode) {
		return null;
	}

	const profile = catalog.language(expected);
	const codes = [...profile.sttCodes, expected, expected.split(/[-_]/)[0]].map(
		(c) => c.toLowerCase(),
	);
	return codes.includes(sttCode.toLowerCase());
};
