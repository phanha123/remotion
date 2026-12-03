import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import emotionsData from '../data/emotions.json';
import languagesData from '../data/languages.json';
import modelsData from '../data/models.json';
import policyData from '../data/policy.json';
import pricingData from '../data/pricing.json';
import proceduralData from '../data/procedural.json';

// Everything the engine knows about models, languages, prices and defaults
// comes from data/*.json, optionally overridden by
//   1. out/audio-cache/catalog/{models,voices}.json  (catalog refresh)
//   2. a project config (night-audio.config.json)
// Nothing about a specific language, model, voice or price is hardcoded in
// the engine logic.

export type ModelKind = 'tts' | 'stt' | 'music' | 'sfx';
export type ConcurrencyGroup = 'tts' | 'flash' | 'music' | 'sfx' | 'stt';

export type ModelInfo = {
	id: string;
	kind: ModelKind;
	// null = unknown (not documented)
	languages: string[] | null;
	maxCharsPerRequest: number | null;
	audioTags: boolean;
	voiceSettings: string[];
	languageCode: boolean;
	stitching: boolean | null;
	// usable with the Text to Dialogue API (null = undocumented)
	dialogue: boolean | null;
	phonemes: 'all' | 'english' | 'none';
	textNormalization: 'auto' | 'on' | 'off' | null;
	group: ConcurrencyGroup | null;
	deprecated: boolean;
	notes: string[];
};

export type Rate = {
	creditsPerChar: number | null;
	creditsPerSecond: number | null;
	measured: boolean;
	basis: string;
};

export type LanguageProfile = {
	code: string;
	name: string;
	sttCodes: string[];
	unit: 'word' | 'char';
	captionMaxCps: number;
	captionMaxLineWidth: number;
	captionMinMs: number;
	vowels: string;
	qaMaxErrorRate: number;
	// kana<->kanji rewrites in an STT transcript are spelling, not misreads
	qaScriptVariants: boolean;
	known: boolean;
};

export type ConformPolicy = typeof policyData.conform;
export type Policy = {
	stages: Record<
		string,
		{default: string[]; byLanguage: Record<string, string[]>}
	>;
	fallbackLatin: string;
	mixedScriptThreshold: number;
	autoEmotion: boolean;
	chunkChars: number;
	sampleChars: number;
	defaultVoiceSettings: {stability: number; similarity_boost: number};
	conform: ConformPolicy;
	captions: typeof policyData.captions;
	timeline: typeof policyData.timeline;
	qa: typeof policyData.qa;
	sound: SoundPolicy;
	dialogue: {maxChars: number; maxVoices: number; models: string[]};
};

export type SoundPolicy = Omit<
	typeof policyData.sound,
	'$comment' | 'buses'
> & {
	buses: Record<string, BusPolicy>;
};

export type BusPolicy = {
	targetLufs: number;
	// never boost an asset past this true peak (dBTP)
	peakCeiling: number;
	fadeMs: number;
	duck: {
		threshold: number;
		ratio: number;
		attack: number;
		release: number;
	} | null;
};

export type Recipe = {
	kind: 'music' | 'ambience' | 'sfx';
	tags: string[];
	graph: string;
};

export type EmotionInfo = {tag: string | null; stabilityDelta: number};

export type VoiceInfo = {
	voiceId: string;
	name: string | null;
	// language codes (ISO 639-1) the voice is verified for, per model
	verifiedLanguages: {language: string; modelId: string | null}[];
};

export type CatalogConfig = {
	tier: string | null;
	models: Record<string, Partial<ModelInfo>> | null;
	rates: Record<string, Partial<Rate>> | null;
	languages: Record<string, Partial<LanguageProfile>> | null;
	policy: Partial<Policy> | null;
	emotions: Record<string, EmotionInfo> | null;
	procedural: Record<string, Recipe> | null;
};

const readJson = (file: string): unknown =>
	JSON.parse(readFileSync(file, 'utf8')) as unknown;

const isObject = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

// Deep merge for plain objects; arrays and scalars are replaced.
const merge = <T>(base: T, patch: unknown): T => {
	if (!isObject(base) || !isObject(patch)) {
		return (patch === undefined ? base : patch) as T;
	}

	const out: Record<string, unknown> = {...base};
	for (const [k, v] of Object.entries(patch)) {
		out[k] = k in out ? merge(out[k], v) : v;
	}

	return out as T;
};

export const createCatalog = (config: CatalogConfig) => {
	const lists = modelsData.languageLists as Record<string, string[]>;
	const models: Record<string, ModelInfo> = {};
	for (const [id, raw] of Object.entries(modelsData.models)) {
		models[id] = {
			id,
			...(raw as Omit<ModelInfo, 'id' | 'languages'>),
			languages:
				typeof raw.languages === 'string'
					? (lists[raw.languages] ?? null)
					: null,
		};
	}

	for (const [id, patch] of Object.entries(config.models ?? {})) {
		models[id] = merge(
			models[id] ?? {
				id,
				kind: 'tts',
				languages: null,
				maxCharsPerRequest: null,
				audioTags: false,
				voiceSettings: ['stability', 'similarity_boost'],
				languageCode: true,
				stitching: null,
				dialogue: null,
				phonemes: 'none',
				textNormalization: 'auto',
				group: null,
				deprecated: false,
				notes: ['Added by configuration.'],
			},
			patch,
		);
	}

	const tierName = config.tier ?? pricingData.defaultTier;
	const tier = (
		pricingData.tiers as Record<string, (typeof pricingData.tiers)['creator']>
	)[tierName];
	if (!tier) {
		throw new Error(
			`Unknown subscription tier "${tierName}". Known: ${Object.keys(pricingData.tiers).join(', ')}.`,
		);
	}

	const rates: Record<string, Rate> = merge(
		tier.rates as Record<string, Rate>,
		config.rates ?? {},
	);

	const languageRecords = merge(
		languagesData.languages as Record<
			string,
			Omit<LanguageProfile, 'code' | 'known'>
		>,
		config.languages ?? {},
	);
	const policy: Policy = merge(
		policyData as unknown as Policy,
		config.policy ?? {},
	);
	const emotions: Record<string, EmotionInfo> = merge(
		emotionsData.emotions as Record<string, EmotionInfo>,
		config.emotions ?? {},
	);
	const voices = new Map<string, VoiceInfo>();

	const getModel = (id: string): ModelInfo => {
		const model = models[id];
		if (!model) {
			throw new Error(
				`Unknown model "${id}". Known: ${Object.keys(models).join(', ')}. Add it via night-audio.config.json or catalog refresh.`,
			);
		}

		return model;
	};

	const language = (code: string): LanguageProfile => {
		const base = code.toLowerCase().split(/[-_]/)[0];
		const record = languageRecords[code] ?? languageRecords[base];
		return {
			code,
			...(record ?? languageRecords.default),
			known: Boolean(record),
		} as LanguageProfile;
	};

	// true / false / null (= model's language list unknown)
	const supports = (modelId: string, lang: string): boolean | null => {
		const model = getModel(modelId);
		if (model.languages === null) {
			return null;
		}

		const base = lang.toLowerCase().split(/[-_]/)[0];
		return model.languages.includes(lang) || model.languages.includes(base);
	};

	const rate = (modelId: string): Rate =>
		rates[modelId] ?? {
			creditsPerChar: null,
			creditsPerSecond: null,
			measured: false,
			basis: 'no rate configured',
		};

	const concurrency = (group: ConcurrencyGroup | null): number => {
		const table = tier.concurrency as Record<string, number>;
		// Unknown group: the strictest documented limit.
		return group === null
			? Math.min(...Object.values(table))
			: (table[group] ?? Math.min(...Object.values(table)));
	};

	return {
		tier: tierName,
		models,
		policy,
		emotions,
		procedural: merge(
			proceduralData.recipes as Record<string, Recipe>,
			config.procedural ?? {},
		),
		// punctuation suffix -> emotion, used when autoEmotion is on
		autoEmotions: Object.fromEntries(
			Object.entries(emotionsData.auto).filter(([, e]) => e in emotions),
		) as Record<string, string>,
		voices,
		outputFormats: tier.outputFormats,
		scriptDefaults: languagesData.scriptDefaults as Record<string, string>,
		languageCodes: Object.keys(languageRecords).filter((k) => k !== 'default'),
		getModel,
		language,
		supports,
		rate,
		concurrency,
		concurrencyTable: tier.concurrency as Record<ConcurrencyGroup, number>,
	};
};

export type Catalog = ReturnType<typeof createCatalog>;

export const EMPTY_CONFIG: CatalogConfig = {
	tier: null,
	models: null,
	rates: null,
	languages: null,
	policy: null,
	emotions: null,
	procedural: null,
};

// Shape of `GET /v1/models` (ModelResponseModel), mapped onto ModelInfo.
export const modelsFromApi = (
	response: unknown,
): Record<string, Partial<ModelInfo>> => {
	if (!Array.isArray(response)) {
		throw new Error('Expected an array from GET /v1/models.');
	}

	const out: Record<string, Partial<ModelInfo>> = {};
	for (const item of response) {
		if (!isObject(item) || typeof item.model_id !== 'string') {
			continue;
		}

		const patch: Partial<ModelInfo> = {};
		if (Array.isArray(item.languages)) {
			patch.languages = item.languages
				.map((l) => (isObject(l) ? l.language_id : null))
				.filter((l): l is string => typeof l === 'string');
		}

		if (typeof item.maximum_text_length_per_request === 'number') {
			patch.maxCharsPerRequest = item.maximum_text_length_per_request;
		}

		if (
			typeof item.can_do_text_to_speech === 'boolean' &&
			item.can_do_text_to_speech
		) {
			patch.kind = 'tts';
		}

		if (
			typeof item.concurrency_group === 'string' &&
			['tts', 'flash', 'music', 'sfx', 'stt'].includes(item.concurrency_group)
		) {
			patch.group = item.concurrency_group as ConcurrencyGroup;
		}

		out[item.model_id] = patch;
	}

	return out;
};

// Shape of `GET /v2/voices` voices[].
export const voicesFromApi = (response: unknown): VoiceInfo[] => {
	const list =
		isObject(response) && Array.isArray(response.voices) ? response.voices : [];
	return list
		.filter(
			(v): v is Record<string, unknown> =>
				isObject(v) && typeof v.voice_id === 'string',
		)
		.map((v) => ({
			voiceId: v.voice_id as string,
			name: typeof v.name === 'string' ? v.name : null,
			verifiedLanguages: (Array.isArray(v.verified_languages)
				? v.verified_languages
				: []
			)
				.filter(isObject)
				.map((l) => ({
					language: String(l.language ?? ''),
					modelId: typeof l.model_id === 'string' ? l.model_id : null,
				}))
				.filter((l) => l.language),
		}));
};

// Load the catalog with all override layers. `projectConfig` is the path of a
// night-audio.config.json (may not exist).
export const loadCatalog = ({
	overridesDir,
	projectConfig,
}: {
	overridesDir: string | null;
	projectConfig: string | null;
}): Catalog => {
	let config: CatalogConfig = {...EMPTY_CONFIG};
	if (overridesDir) {
		const modelsFile = path.join(overridesDir, 'models.json');
		if (existsSync(modelsFile)) {
			config = {...config, models: modelsFromApi(readJson(modelsFile))};
		}
	}

	if (projectConfig && existsSync(projectConfig)) {
		const project = readJson(projectConfig);
		if (!isObject(project)) {
			throw new Error(`${projectConfig} must contain a JSON object.`);
		}

		config = {
			tier: typeof project.tier === 'string' ? project.tier : config.tier,
			models: merge(config.models ?? {}, project.models ?? {}),
			rates: (project.rates as CatalogConfig['rates']) ?? null,
			languages: (project.languages as CatalogConfig['languages']) ?? null,
			policy: (project.policy as CatalogConfig['policy']) ?? null,
			emotions: (project.emotions as CatalogConfig['emotions']) ?? null,
			procedural: (project.procedural as CatalogConfig['procedural']) ?? null,
		};
	}

	const catalog = createCatalog(config);
	if (overridesDir) {
		const voicesFile = path.join(overridesDir, 'voices.json');
		if (existsSync(voicesFile)) {
			for (const voice of voicesFromApi(readJson(voicesFile))) {
				catalog.voices.set(voice.voiceId, voice);
			}
		}
	}

	return catalog;
};

export const outputExtension = (format: string) =>
	format.startsWith('mp3')
		? 'mp3'
		: format.startsWith('opus')
			? 'opus'
			: format.startsWith('wav')
				? 'wav'
				: 'pcm';
