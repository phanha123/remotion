import type {Catalog} from './catalog';

// Lip-sync keyframes from word timings: one mouth opening per syllable
// nucleus, language-aware, with the attack/release limits that
// lib/illustrated-story/motion.ts#talk uses (80 ms / 120 ms).

export type MouthKey = {ms: number; open: number};

const SMALL_KANA = /[ぁぃぅぇぉゃゅょゎっァィゥェォャュョヮッー]/u;

export const countSyllables = (
	word: string,
	language: string,
	catalog: Catalog,
): number => {
	const chars = [...word.normalize('NFC')];
	let n = 0;
	let inVowel = false;
	const {vowels} = catalog.language(language);
	for (const ch of chars) {
		if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(ch)) {
			// one beat per mora; small kana/long marks attach to the previous one
			n += SMALL_KANA.test(ch) ? 0 : 1;
			inVowel = false;
		} else if (/[\p{Script=Hangul}\p{Script=Han}]/u.test(ch)) {
			n += 1;
			inVowel = false;
		} else if (/\p{L}/u.test(ch)) {
			const isVowel = vowels.includes(ch.toLowerCase());
			if (isVowel && !inVowel) {
				n++;
			}

			inVowel = isVowel;
		} else if (/\p{N}/u.test(ch)) {
			n += 1;
			inVowel = false;
		} else {
			inVowel = false;
		}
	}

	return Math.max(n, chars.some((c) => /[\p{L}\p{N}]/u.test(c)) ? 1 : 0);
};

export const buildMouth = (
	units: {text: string; startMs: number; endMs: number}[],
	language: string,
	catalog: Catalog,
): MouthKey[] => {
	const ATTACK = 80;
	const RELEASE = 120;
	const keys: MouthKey[] = [];
	for (const unit of units) {
		const syllables = countSyllables(unit.text, language, catalog);
		const duration = unit.endMs - unit.startMs;
		if (syllables === 0 || duration <= 0) {
			continue;
		}

		const step = duration / syllables;
		for (let s = 0; s < syllables; s++) {
			const start = unit.startMs + s * step;
			const peak = start + Math.min(ATTACK, step / 2);
			const close = start + Math.min(step, Math.max(step - 10, ATTACK + 10));
			keys.push({ms: Math.round(start), open: 0});
			keys.push({ms: Math.round(peak), open: step >= ATTACK ? 1 : 0.6});
			// The last syllable closes over the release time, never before the word ends.
			keys.push(
				s === syllables - 1
					? {ms: Math.round(Math.max(close, unit.endMs) + RELEASE / 2), open: 0}
					: {ms: Math.round(close), open: 0.25},
			);
		}
	}

	// Sort, keep times strictly increasing, merge duplicates by max opening.
	keys.sort((a, b) => a.ms - b.ms);
	const out: MouthKey[] = [];
	for (const key of keys) {
		const last = out.at(-1);
		if (last && last.ms >= key.ms) {
			last.open = Math.max(last.open, key.open);
			continue;
		}

		out.push({...key});
	}

	return out;
};
