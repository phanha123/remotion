import type {ModelInfo} from './catalog';
import {canonicalJson, sha256} from './fingerprint';

// Pronunciation lexicons for names, places, loanwords and mixed-language text.
// One JSON format is used to (a) build a W3C PLS file for upload to
// ElevenLabs and (b) apply alias rules locally when a model ignores
// dictionaries or the lexicon has not been uploaded. Captions always keep the
// original spelling.

export type LexiconRule = {
	grapheme: string;
	alias: string | null;
	phoneme: string | null;
	alphabet: 'ipa' | 'cmu' | null;
	caseSensitive: boolean;
};

export type Lexicon = {
	name: string;
	// BCP-47 / ISO code the lexicon applies to; '*' = every language.
	language: string;
	rules: LexiconRule[];
	// Locator of the uploaded copy, if any (set after `lexicon push`).
	remote: {id: string; versionId: string} | null;
};

export const parseLexicon = (input: unknown, where: string): Lexicon => {
	const raw = input as Record<string, unknown>;
	if (!raw || typeof raw !== 'object' || !Array.isArray(raw.rules)) {
		throw new Error(`${where}: lexicon needs a rules array`);
	}

	const rules = raw.rules.map((r, i) => {
		const rule = r as Record<string, unknown>;
		if (typeof rule.grapheme !== 'string' || !rule.grapheme.trim()) {
			throw new Error(`${where}.rules[${i}].grapheme is required`);
		}

		const alias = typeof rule.alias === 'string' ? rule.alias : null;
		const phoneme = typeof rule.phoneme === 'string' ? rule.phoneme : null;
		if (alias === null && phoneme === null) {
			throw new Error(`${where}.rules[${i}] needs alias or phoneme`);
		}

		const alphabet =
			rule.alphabet === 'cmu' ? 'cmu' : phoneme === null ? null : 'ipa';
		return {
			grapheme: rule.grapheme.normalize('NFC'),
			alias: alias?.normalize('NFC') ?? null,
			phoneme,
			alphabet,
			caseSensitive: rule.caseSensitive !== false,
		} satisfies LexiconRule;
	});
	const remote = raw.remote as Record<string, unknown> | undefined;
	return {
		name: typeof raw.name === 'string' ? raw.name : 'lexicon',
		language: typeof raw.language === 'string' ? raw.language : '*',
		rules,
		remote:
			remote &&
			typeof remote.id === 'string' &&
			typeof remote.versionId === 'string'
				? {id: remote.id, versionId: remote.versionId}
				: null,
	};
};

export const lexiconVersion = (lexicon: Lexicon) =>
	sha256(
		canonicalJson({language: lexicon.language, rules: lexicon.rules}),
	).slice(0, 16);

const escapeXml = (s: string) =>
	s
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

export const buildPls = (lexicon: Lexicon): string => {
	const alphabet =
		lexicon.rules.find((r) => r.phoneme !== null)?.alphabet === 'cmu'
			? 'x-cmu'
			: 'ipa';
	const lang = lexicon.language === '*' ? 'und' : lexicon.language;
	const lexemes = lexicon.rules.map((r) =>
		[
			'  <lexeme>',
			`    <grapheme>${escapeXml(r.grapheme)}</grapheme>`,
			r.phoneme === null
				? `    <alias>${escapeXml(r.alias as string)}</alias>`
				: `    <phoneme>${escapeXml(r.phoneme)}</phoneme>`,
			'  </lexeme>',
		].join('\n'),
	);
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		`<lexicon version="1.0" xmlns="http://www.w3.org/2005/01/pronunciation-lexicon" alphabet="${alphabet}" xml:lang="${escapeXml(lang)}">`,
		...lexemes,
		'</lexicon>',
		'',
	].join('\n');
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Languages written without spaces: no word-boundary check.
const scriptless = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

export const appliesTo = (lexicon: Lexicon, language: string) =>
	lexicon.language === '*' ||
	lexicon.language === language ||
	lexicon.language.split(/[-_]/)[0] === language.split(/[-_]/)[0];

export type LexiconPlan = {
	text: string;
	locators: {pronunciation_dictionary_id: string; version_id: string}[];
	warnings: string[];
};

// Decide, per line, which lexicons go to the API as locators and which are
// applied locally. First matching rule wins, as on ElevenLabs.
export const applyLexicons = (
	text: string,
	lexicons: Lexicon[],
	language: string,
	model: ModelInfo,
): LexiconPlan => {
	const warnings: string[] = [];
	const locators: LexiconPlan['locators'] = [];
	let out = text;
	const english = language.split(/[-_]/)[0] === 'en';
	const phonemesOk =
		model.phonemes === 'all' || (model.phonemes === 'english' && english);
	for (const lexicon of lexicons.filter((l) => appliesTo(l, language))) {
		const remoteUsable =
			lexicon.remote !== null &&
			(phonemesOk || lexicon.rules.every((r) => r.phoneme === null)) &&
			locators.length < 3;
		if (remoteUsable && lexicon.remote) {
			locators.push({
				pronunciation_dictionary_id: lexicon.remote.id,
				version_id: lexicon.remote.versionId,
			});
			continue;
		}

		const done = new Set<string>();
		for (const rule of lexicon.rules) {
			const key = rule.caseSensitive
				? rule.grapheme
				: rule.grapheme.toLowerCase();
			if (done.has(key)) {
				continue;
			}

			const replacement =
				rule.alias ??
				(phonemesOk && rule.phoneme !== null && model.phonemes === 'all'
					? `/${rule.phoneme}/`
					: null);
			if (replacement === null) {
				warnings.push(
					`${lexicon.name}: "${rule.grapheme}" has only a phoneme, which ${model.id} cannot use locally; add an alias or push the lexicon`,
				);
				continue;
			}

			const body = escapeRegex(rule.grapheme);
			const pattern = scriptless.test(rule.grapheme)
				? body
				: `(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`;
			const re = new RegExp(pattern, rule.caseSensitive ? 'gu' : 'giu');
			if (re.test(out)) {
				done.add(key);
				out = out.replace(re, replacement);
			}
		}
	}

	return {text: out, locators, warnings};
};
