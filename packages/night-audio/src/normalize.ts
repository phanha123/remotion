// Text preparation. `text` is what viewers read (captions); `spoken` is what
// the model receives. They start identical and only diverge through explicit
// `spoken` overrides, project text rules or lexicon aliases.

export type TextRule = {
	pattern: string;
	flags: string | null;
	replace: string;
	// Only apply to lines in this language (ISO code); null = all.
	language: string | null;
};

// NFC + single spaces. Text pasted from different editors mixes NFC/NFD, which
// would otherwise create different fingerprints for the same sentence.
export const normalizeText = (text: string) =>
	text.normalize('NFC').replace(/\s+/g, ' ').trim();

export const applyTextRules = (
	text: string,
	rules: TextRule[],
	language: string,
): string => {
	let out = text;
	for (const rule of rules) {
		if (rule.language !== null && rule.language !== language) {
			continue;
		}

		const flags = rule.flags ?? 'gu';
		out = out.replace(
			new RegExp(rule.pattern, flags.includes('g') ? flags : flags + 'g'),
			rule.replace,
		);
	}

	return normalizeText(out);
};

export const parseTextRules = (input: unknown): TextRule[] => {
	if (input === undefined || input === null) {
		return [];
	}

	if (!Array.isArray(input)) {
		throw new Error('textRules must be an array');
	}

	return input.map((raw, i) => {
		const r = raw as Record<string, unknown>;
		if (typeof r.pattern !== 'string' || typeof r.replace !== 'string') {
			throw new Error(`textRules[${i}] needs string pattern and replace`);
		}

		try {
			RegExp(r.pattern, typeof r.flags === 'string' ? r.flags : 'gu');
		} catch (err) {
			throw new Error(
				`textRules[${i}].pattern is invalid: ${(err as Error).message}`,
			);
		}

		return {
			pattern: r.pattern,
			flags: typeof r.flags === 'string' ? r.flags : null,
			replace: r.replace,
			language: typeof r.language === 'string' ? r.language : null,
		};
	});
};

const WIDE_SCRIPT =
	/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

// Display width: CJK, kana, Hangul, CJK punctuation (U+3000-U+303F) and
// full-width forms (U+FF00-U+FFEF) count 2. Ranges are compared numerically
// because formatters rewrite those escapes as invisible literal whitespace.
export const displayWidth = (text: string): number => {
	let width = 0;
	for (const ch of text) {
		const cp = ch.codePointAt(0) ?? 0;
		const wide =
			WIDE_SCRIPT.test(ch) ||
			(cp >= 0x3000 && cp <= 0x303f) ||
			(cp >= 0xff00 && cp <= 0xffef);
		width += wide ? 2 : 1;
	}

	return width;
};
