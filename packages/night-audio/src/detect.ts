import type {Catalog} from './catalog';

// Offline language identification by Unicode script. Good enough to route a
// line to a model/voice/caption profile; anything ambiguous is reported with
// a low confidence so the plan can pin `language` explicitly.

export type Detection = {
	language: string;
	confidence: number;
	scripts: Record<string, number>;
	mixed: boolean;
	// Secondary languages present (e.g. an English name inside Vietnamese).
	secondary: string[];
	reason: string;
};

const SCRIPTS = [
	'Latin',
	'Han',
	'Hiragana',
	'Katakana',
	'Hangul',
	'Cyrillic',
	'Thai',
	'Arabic',
	'Devanagari',
	'Hebrew',
	'Greek',
	'Bengali',
	'Tamil',
	'Georgian',
	'Armenian',
] as const;

const SCRIPT_RE = Object.fromEntries(
	SCRIPTS.map((s) => [s, new RegExp(`\\p{Script=${s}}`, 'u')]),
) as Record<(typeof SCRIPTS)[number], RegExp>;

// Letters that exist in Vietnamese but not in other Latin orthographies the
// models support: breve/horn vowels, đ, and dot-below/hook-above tone marks.
const VIETNAMESE_ONLY =
	/[ăắằẳẵặơớờởỡợưứừửữựđạảẹẻẽệểễịỉọỏộổỗụủỳỵỷỹầấậẩẫềếồốặ]/iu;

export const scriptCounts = (text: string): Record<string, number> => {
	const counts: Record<string, number> = {};
	for (const ch of text.normalize('NFC')) {
		if (!/\p{L}/u.test(ch)) {
			continue;
		}

		const script = SCRIPTS.find((s) => SCRIPT_RE[s].test(ch)) ?? 'Other';
		counts[script] = (counts[script] ?? 0) + 1;
	}

	return counts;
};

const latinLanguage = (text: string, catalog: Catalog) => {
	const words = text
		.normalize('NFC')
		.split(/[^\p{Script=Latin}]+/u)
		.filter(Boolean);
	const viWords = words.filter((w) => VIETNAMESE_ONLY.test(w)).length;
	if (words.length > 0 && viWords / words.length >= 0.2) {
		return {
			language: 'vi',
			confidence: Math.min(0.99, 0.6 + viWords / words.length),
			reason: `${viWords}/${words.length} words carry Vietnamese-only letters`,
		};
	}

	return {
		language: catalog.policy.fallbackLatin,
		// Plain ASCII words are very likely the configured Latin default; text
		// with non-Vietnamese accents (é, ü...) stays uncertain.
		confidence: viWords > 0 ? 0.4 : /^[ -~\s]*$/.test(text) ? 0.75 : 0.6,
		reason: `Latin script without Vietnamese marks -> fallbackLatin "${catalog.policy.fallbackLatin}"`,
	};
};

export const detectLanguage = (text: string, catalog: Catalog): Detection => {
	const scripts = scriptCounts(text);
	const total = Object.values(scripts).reduce((a, b) => a + b, 0);
	if (total === 0) {
		return {
			language: catalog.policy.fallbackLatin,
			confidence: 0,
			scripts,
			mixed: false,
			secondary: [],
			reason: 'no letters',
		};
	}

	const kana = (scripts.Hiragana ?? 0) + (scripts.Katakana ?? 0);
	const share = (n: number) => n / total;
	let primary: {language: string; confidence: number; reason: string};
	if (kana > 0 && share(kana + (scripts.Han ?? 0)) >= 0.5) {
		primary = {language: 'ja', confidence: 0.97, reason: 'kana present'};
	} else if (share(scripts.Hangul ?? 0) >= 0.5) {
		primary = {language: 'ko', confidence: 0.98, reason: 'Hangul'};
	} else if (share(scripts.Han ?? 0) >= 0.5) {
		primary = {
			language: catalog.scriptDefaults.Han ?? 'zh',
			confidence: 0.75,
			reason:
				'Han without kana (could also be Cantonese or kanji-only Japanese)',
		};
	} else if (share(scripts.Latin ?? 0) >= 0.5) {
		primary = latinLanguage(text, catalog);
	} else {
		const [top] = Object.entries(scripts).sort((a, b) => b[1] - a[1]);
		const mapped = catalog.scriptDefaults[top[0]];
		primary = mapped
			? {language: mapped, confidence: 0.8, reason: `${top[0]} script`}
			: {
					language: catalog.policy.fallbackLatin,
					confidence: 0.1,
					reason: `unmapped script ${top[0]}`,
				};
	}

	// Aggregate scripts into languages first: Japanese mixes kanji and kana.
	const threshold = catalog.policy.mixedScriptThreshold;
	const byLanguage: Record<string, number> = {};
	for (const [script, count] of Object.entries(scripts)) {
		const lang =
			script === 'Latin'
				? latinLanguage(text, catalog).language
				: script === 'Hiragana' || script === 'Katakana'
					? 'ja'
					: script === 'Han' && (primary.language === 'ja' || kana > 0)
						? 'ja'
						: (catalog.scriptDefaults[script] ?? null);
		if (lang) {
			byLanguage[lang] = (byLanguage[lang] ?? 0) + count;
		}
	}

	const secondary = Object.entries(byLanguage)
		.filter(
			([lang, count]) => lang !== primary.language && share(count) >= threshold,
		)
		.map(([lang]) => lang);

	return {
		...primary,
		scripts,
		mixed: secondary.length > 0,
		secondary,
	};
};
