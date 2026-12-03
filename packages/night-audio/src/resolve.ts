import type {Catalog, ModelInfo} from './catalog';
import {detectLanguage} from './detect';
import {applyLexicons} from './lexicon';
import {applyTextRules} from './normalize';
import type {AudioPlan, PlanLine} from './plan';

// Decides, for each line: language, model, voice, voice settings, emotion tag
// and the exact spoken text. Precedence: line > speaker > plan > policy.

export type ResolvedLine = {
	line: PlanLine;
	speaker: string;
	language: string;
	languageSource: 'line' | 'plan' | 'detected';
	languageConfidence: number;
	// 'dialogue' lines are sent through Text to Dialogue with their scene
	mode: 'tts' | 'dialogue';
	model: ModelInfo;
	voiceId: string;
	voiceSettings: Record<string, number>;
	seed: number | null;
	emotion: string | null;
	// Audio tag prepended to the spoken text, or null.
	tag: string | null;
	// Spoken text without the tag (after spoken override, rules, lexicons).
	spoken: string;
	// Caption text (normalized).
	caption: string;
	locators: {pronunciation_dictionary_id: string; version_id: string}[];
	warnings: string[];
};

const pickModel = ({
	plan,
	line,
	speakerModel,
	language,
	catalog,
	warnings,
	mode,
}: {
	plan: AudioPlan;
	line: PlanLine;
	speakerModel: string | null;
	language: string;
	catalog: Catalog;
	warnings: string[];
	mode: 'tts' | 'dialogue';
}): ModelInfo => {
	const explicit = line.model ?? speakerModel;
	if (
		explicit !== null &&
		mode === 'dialogue' &&
		catalog.getModel(explicit).dialogue !== true
	) {
		throw new Error(
			`Line ${line.id}: scene "${line.scene}" is a dialogue scene but ${explicit} is not documented for Text to Dialogue (use ${catalog.policy.dialogue.models.join(' or ')}).`,
		);
	}

	if (explicit !== null) {
		const supported = catalog.supports(explicit, language);
		if (supported === false) {
			throw new Error(
				`Line ${line.id}: model ${explicit} does not support language "${language}" (per catalog). Choose another model or language.`,
			);
		}

		if (supported === null) {
			warnings.push(
				`${explicit}: language list unknown; "${language}" is unverified`,
			);
		}

		return catalog.getModel(explicit);
	}

	const stage = catalog.policy.stages[plan.stage];
	const candidates =
		mode === 'dialogue'
			? catalog.policy.dialogue.models
			: (stage.byLanguage[language] ?? stage.default);
	for (const id of candidates) {
		const model = catalog.models[id];
		if (
			model &&
			model.kind === 'tts' &&
			!model.deprecated &&
			catalog.supports(id, language) &&
			(mode === 'tts' || model.dialogue === true)
		) {
			return model;
		}
	}

	throw new Error(
		`Line ${line.id}: no ${plan.stage} model in the policy supports "${language}". Tried: ${candidates.join(', ')}.`,
	);
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const resolveLine = (
	plan: AudioPlan,
	line: PlanLine,
	catalog: Catalog,
): ResolvedLine => {
	const warnings: string[] = [];
	const speakerKey = line.speaker ?? plan.narrator;
	const speaker = plan.speakers[speakerKey];

	let language: string;
	let languageSource: ResolvedLine['languageSource'];
	let languageConfidence = 1;
	if (line.language !== null) {
		language = line.language;
		languageSource = 'line';
	} else if (plan.language !== 'auto') {
		language = plan.language;
		languageSource = 'plan';
	} else {
		const detection = detectLanguage(line.spoken ?? line.text, catalog);
		language = detection.language;
		languageSource = 'detected';
		languageConfidence = detection.confidence;
		if (detection.confidence < 0.7) {
			warnings.push(
				`${line.id}: language detected as "${language}" with low confidence (${detection.reason}); set "language" on the line`,
			);
		}

		if (detection.mixed) {
			warnings.push(
				`${line.id}: mixed-language line (${[language, ...detection.secondary].join(' + ')}); consider a lexicon alias for foreign names`,
			);
		}
	}

	if (!catalog.language(language).known) {
		warnings.push(
			`${line.id}: no caption/QA profile for "${language}", using defaults`,
		);
	}

	const mode = plan.scenes?.find((sc) => sc.id === line.scene)?.mode ?? 'tts';
	const model = pickModel({
		plan,
		line,
		speakerModel: speaker.model,
		language,
		catalog,
		warnings,
		mode,
	});

	const voiceId =
		speaker.voices[language] ??
		speaker.voices[language.split(/[-_]/)[0]] ??
		speaker.voiceId;
	if (voiceId === null) {
		throw new Error(
			`Line ${line.id}: speaker "${speakerKey}" has no voice for "${language}". Add speakers.${speakerKey}.voices.${language} or voiceId.`,
		);
	}

	const known = catalog.voices.get(voiceId);
	if (known && known.verifiedLanguages.length > 0) {
		// ElevenLabs verifies a voice per (language, model). Verification on any
		// model means the voice is suited to that language; v3/v4 speak other
		// models' verified languages natively, so only a language the voice was
		// never verified for is worth a warning.
		const langBase = language.split(/[-_]/)[0];
		const verified = known.verifiedLanguages.some(
			(v) => v.language.split(/[-_]/)[0] === langBase,
		);
		if (!verified) {
			warnings.push(
				`${line.id}: voice ${known.name ?? voiceId} is not verified for ${language} on any model; expect an accent`,
			);
		}
	}

	// Emotion: free-form direction > line emotion > speaker emotion > auto.
	// Captions keep the author's own line breaks (story.ts folds long lines
	// with \n and the episode validator compares caption text exactly).
	const caption = line.text
		.normalize('NFC')
		.split('\n')
		.map((l) => l.replace(/\s+/g, ' ').trim())
		.filter(Boolean)
		.join('\n');
	let emotion = line.emotion ?? speaker.emotion;
	const auto = plan.autoEmotion ?? catalog.policy.autoEmotion;
	if (emotion === null && line.direction === null && auto) {
		// Longest suffix first so "..." wins over ".".
		const rules = Object.entries(catalog.autoEmotions).sort(
			(a, b) => b[0].length - a[0].length,
		);
		emotion = rules.find(([suffix]) => caption.endsWith(suffix))?.[1] ?? null;
	}

	const emotionInfo = emotion === null ? null : catalog.emotions[emotion];
	let tag: string | null = line.direction ?? emotionInfo?.tag ?? null;
	if (tag !== null && !model.audioTags) {
		warnings.push(
			`${line.id}: ${model.id} has no audio tags; "${tag}" not sent`,
		);
		tag = null;
	}

	const defaults = catalog.policy.defaultVoiceSettings;
	let stability = speaker.stability ?? defaults.stability;
	// Tag models are steered by the tag; stability nudges are only applied to
	// models with continuous voice settings and no tags.
	if (emotionInfo && !model.audioTags && emotionInfo.stabilityDelta !== 0) {
		stability = clamp01(stability + emotionInfo.stabilityDelta);
	}

	const requested: Record<string, number | null> = {
		stability,
		similarity_boost: speaker.similarityBoost ?? defaults.similarity_boost,
		style: speaker.style,
		speed: speaker.speed,
	};
	const voiceSettings: Record<string, number> = {};
	for (const [key, value] of Object.entries(requested)) {
		if (value === null) {
			continue;
		}

		if (model.voiceSettings.includes(key)) {
			voiceSettings[key] = value;
		} else {
			warnings.push(`${line.id}: ${model.id} ignores ${key}; not sent`);
		}
	}

	const base = applyTextRules(
		line.spoken ?? line.text,
		plan.textRules,
		language,
	);
	const lexed = applyLexicons(base, plan.lexicons, language, model);
	warnings.push(...lexed.warnings.map((w) => `${line.id}: ${w}`));
	const locators = [...plan.dictionaries, ...lexed.locators].slice(0, 3);
	if (plan.dictionaries.length + lexed.locators.length > 3) {
		warnings.push(`${line.id}: more than 3 dictionaries; extras dropped`);
	}

	return {
		line,
		speaker: speakerKey,
		language,
		languageSource,
		languageConfidence,
		mode,
		model,
		voiceId,
		voiceSettings,
		seed: speaker.seed,
		emotion,
		tag,
		spoken: lexed.text,
		caption,
		locators,
		warnings,
	};
};
