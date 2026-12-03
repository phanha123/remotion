import type {Catalog} from './catalog';
import {canonicalJson, fingerprint} from './fingerprint';
import type {AudioPlan} from './plan';
import {type ResolvedLine, resolveLine} from './resolve';

export {normalizeText} from './normalize';

export type LineSpan = {
	id: string;
	// Whole line inside body.text, including any "[tag] " prefix.
	start: number;
	end: number;
	// Where the spoken words begin (after the tag prefix).
	textStart: number;
};

export type TtsChunk = {
	fingerprint: string;
	scene: string;
	speaker: string;
	language: string;
	model: string;
	voiceId: string;
	lineIds: string[];
	lines: ResolvedLine[];
	lineSpans: LineSpan[];
	chars: number;
	path: string;
	query: Record<string, string>;
	body: Record<string, unknown>;
	warnings: string[];
	// 'dialogue' chunks use Text to Dialogue (several voices, one request)
	mode: 'tts' | 'dialogue';
	cacheKind: 'tts' | 'dialogue';
	// Text the character alignment refers to (lineSpans index into it).
	alignText: string;
	voiceIds: string[];
};

const spokenWithTag = (r: ResolvedLine) =>
	r.tag === null ? r.spoken : `[${r.tag}] ${r.spoken}`;

// Lines can share a request only if every request-level parameter matches.
const groupKey = (r: ResolvedLine) =>
	r.mode === 'dialogue'
		? canonicalJson({
				scene: r.line.scene,
				mode: 'dialogue',
				language: r.language,
				model: r.model.id,
				seed: r.seed,
				locators: r.locators,
			})
		: canonicalJson({
				scene: r.line.scene,
				speaker: r.speaker,
				language: r.language,
				model: r.model.id,
				voice: r.voiceId,
				settings: r.voiceSettings,
				seed: r.seed,
				locators: r.locators,
			});

export const resolvePlan = (plan: AudioPlan, catalog: Catalog) =>
	plan.lines.map((line) => resolveLine(plan, line, catalog));

export const buildTtsChunks = (
	plan: AudioPlan,
	catalog: Catalog,
): TtsChunk[] => {
	const resolved = resolvePlan(plan, catalog);
	const chunkChars = plan.chunkChars ?? catalog.policy.chunkChars;
	const groups: ResolvedLine[][] = [];
	let current: ResolvedLine[] = [];
	let currentKey = '';
	let currentChars = 0;

	for (const r of resolved) {
		const max = r.model.maxCharsPerRequest;
		const addition = spokenWithTag(r).length + 1;
		if (max !== null && addition > max) {
			throw new Error(
				`Line ${r.line.id} is ${addition} characters, above the ${r.model.id} per-request limit (${max}). Split it.`,
			);
		}

		const dialogue = r.mode === 'dialogue';
		const limit = Math.min(
			dialogue ? catalog.policy.dialogue.maxChars : chunkChars,
			max ?? Infinity,
		);
		const key = groupKey(r);
		const voices = new Set([...current.map((c) => c.voiceId), r.voiceId]);
		if (
			current.length > 0 &&
			(key !== currentKey ||
				currentChars + addition > limit ||
				(dialogue && voices.size > catalog.policy.dialogue.maxVoices))
		) {
			groups.push(current);
			current = [];
			currentChars = 0;
		}

		current.push(r);
		currentKey = key;
		currentChars += addition;
	}

	if (current.length > 0) {
		groups.push(current);
	}

	return groups.map((lines) => {
		const first = lines[0];
		const {model} = first;
		const lineSpans: LineSpan[] = [];
		let text = '';
		for (const r of lines) {
			if (text) {
				text += '\n';
			}

			const start = text.length;
			const prefix = r.tag === null ? '' : `[${r.tag}] `;
			text += prefix + r.spoken;
			lineSpans.push({
				id: r.line.id,
				start,
				end: text.length,
				textStart: start + prefix.length,
			});
		}

		const dialogue = first.mode === 'dialogue';
		const body: Record<string, unknown> = dialogue
			? {
					inputs: lines.map((r) => ({
						text: spokenWithTag(r),
						voice_id: r.voiceId,
					})),
					model_id: model.id,
				}
			: {
					text,
					model_id: model.id,
					voice_settings: first.voiceSettings,
				};
		if (dialogue && typeof first.voiceSettings.stability === 'number') {
			// Dialogue takes one settings object for all voices; only stability
			// is sent (the similarity field name differs from TTS and is unverified).
			body.settings = {stability: first.voiceSettings.stability};
		}

		if (model.languageCode) {
			body.language_code = first.language;
		}

		if (model.textNormalization !== null) {
			body.apply_text_normalization = model.textNormalization;
		}

		if (first.seed !== null) {
			body.seed = first.seed;
		}

		if (first.locators.length > 0) {
			body.pronunciation_dictionary_locators = first.locators;
		}

		const path = dialogue
			? '/v1/text-to-dialogue/with-timestamps'
			: `/v1/text-to-speech/${encodeURIComponent(first.voiceId)}/with-timestamps`;
		const query = {output_format: plan.outputFormat};
		const warnings = lines.flatMap((r) => r.warnings);
		if (model.deprecated) {
			warnings.push(`${model.id} is deprecated`);
		}

		return {
			fingerprint: fingerprint(dialogue ? 'dialogue' : 'tts', {
				path,
				query,
				body,
			}),
			scene: first.line.scene,
			speaker: first.speaker,
			language: first.language,
			model: model.id,
			voiceId: first.voiceId,
			lineIds: lines.map((r) => r.line.id),
			lines,
			lineSpans,
			chars: text.length,
			path,
			query,
			body,
			warnings,
			mode: first.mode,
			cacheKind: dialogue ? 'dialogue' : 'tts',
			alignText: text,
			voiceIds: [...new Set(lines.map((r) => r.voiceId))],
		};
	});
};
