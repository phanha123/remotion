import {readFileSync} from 'node:fs';
import path from 'node:path';
import type {Catalog} from './catalog';
import {type Lexicon, parseLexicon} from './lexicon';
import {parseTextRules, type TextRule} from './normalize';

// Engine input, written by any skill/agent/project. Schema 1 (Phase 1,
// Vietnamese-only) is still accepted and produces byte-identical requests.
//
// Schema 2 adds: `language` ("auto" or a code), `stage` (final|draft),
// `speakers` (per-language voices), per-line `language`/`model`/`emotion`/
// `spoken`, `lexicons`, `textRules` and `autoEmotion`.

export type SpeakerProfile = {
	voiceId: string | null;
	// language code -> voice id (overrides voiceId for that language)
	voices: Record<string, string>;
	model: string | null;
	stability: number | null;
	similarityBoost: number | null;
	style: number | null;
	speed: number | null;
	seed: number | null;
	emotion: string | null;
};

export type PlanLine = {
	id: string;
	scene: string;
	// Key into `speakers`; null = narrator.
	speaker: string | null;
	// Caption text, exactly as shown on screen.
	text: string;
	// What the model should say, if different from `text`.
	spoken: string | null;
	language: string | null;
	model: string | null;
	emotion: string | null;
	// Free-form audio tag such as "under his breath" (v3/v4 only).
	direction: string | null;
};

export type PronunciationLocator = {
	pronunciation_dictionary_id: string;
	version_id: string;
};

export type PlanScene = {
	id: string;
	// 'dialogue': all lines of the scene go to Text to Dialogue in one request
	mode: 'tts' | 'dialogue';
	// silent scene (title/end card) length; null for voiced scenes
	frames: number | null;
	// frames held after the last line; null = policy timeline.tailFrames
	tailFrames: number | null;
};

export type AudioPlan = {
	schema: 1 | 2;
	episode: string;
	// "auto" or a language code
	language: string;
	stage: string;
	outputFormat: string;
	budgetCredits: number;
	narrator: string;
	speakers: Record<string, SpeakerProfile>;
	dictionaries: PronunciationLocator[];
	lexicons: Lexicon[];
	textRules: TextRule[];
	autoEmotion: boolean | null;
	chunkChars: number | null;
	lines: PlanLine[];
	// optional explicit scene order (incl. silent cards); null = order of lines
	scenes: PlanScene[] | null;
};

const isObject = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

const str = (v: unknown) =>
	typeof v === 'string' && v.trim() ? v.trim() : null;
const num = (v: unknown) =>
	typeof v === 'number' && Number.isFinite(v) ? v : null;

export const parseAudioPlan = (
	input: unknown,
	catalog: Catalog,
	// Directory that relative lexicon paths resolve against; null = inline only.
	baseDir: string | null,
): AudioPlan => {
	const errors: string[] = [];
	const need = (ok: boolean, message: string) => {
		if (!ok) {
			errors.push(message);
		}
	};

	if (!isObject(input)) {
		throw new Error('Audio plan must be a JSON object.');
	}

	const {schema} = input;
	need(schema === 1 || schema === 2, 'schema must be 1 or 2');
	need(
		typeof input.episode === 'string' && /^[a-z0-9-]+$/.test(input.episode),
		'episode must be a kebab-case slug',
	);
	need(
		typeof input.budgetCredits === 'number' && input.budgetCredits >= 0,
		'budgetCredits must be a number >= 0',
	);
	const format = input.outputFormat ?? 'mp3_44100_192';
	need(
		typeof format === 'string' && catalog.outputFormats.includes(format),
		`outputFormat must be one of ${catalog.outputFormats.join(', ')} on the ${catalog.tier} tier`,
	);

	const language =
		schema === 1
			? (str(input.languageCode) ?? 'vi')
			: (str(input.language) ?? 'auto');
	const stage = str(input.stage) ?? 'final';
	need(
		stage in catalog.policy.stages,
		`stage must be one of ${Object.keys(catalog.policy.stages).join(', ')}`,
	);
	const narrator = str(input.narrator) ?? 'narrator';
	const rawSpeakers = schema === 1 ? input.voices : input.speakers;
	const speakerField = schema === 1 ? 'voices' : 'speakers';
	const speakers: Record<string, SpeakerProfile> = {};
	if (!isObject(rawSpeakers)) {
		errors.push(`${speakerField} must be an object keyed by speaker`);
	} else {
		for (const [key, raw] of Object.entries(rawSpeakers)) {
			if (!isObject(raw)) {
				errors.push(`${speakerField}.${key} must be an object`);
				continue;
			}

			const voices: Record<string, string> = {};
			if (isObject(raw.voices)) {
				for (const [lang, id] of Object.entries(raw.voices)) {
					if (typeof id === 'string' && id) {
						voices[lang] = id;
					} else {
						errors.push(
							`${speakerField}.${key}.voices.${lang} must be a voice id`,
						);
					}
				}
			}

			const profile: SpeakerProfile = {
				voiceId: str(raw.voiceId),
				voices,
				// Schema 1 defaulted to eleven_v4 and fixed 0.5/0.75; keep that so
				// existing plans produce identical requests and fingerprints.
				model: str(raw.model) ?? (schema === 1 ? 'eleven_v4' : null),
				stability: num(raw.stability) ?? (schema === 1 ? 0.5 : null),
				similarityBoost:
					num(raw.similarityBoost) ?? (schema === 1 ? 0.75 : null),
				style: num(raw.style),
				speed: num(raw.speed),
				seed: num(raw.seed),
				emotion: str(raw.emotion),
			};
			need(
				profile.voiceId !== null || Object.keys(voices).length > 0,
				`${speakerField}.${key} needs voiceId or voices{lang: id}`,
			);
			for (const field of ['stability', 'similarityBoost', 'style'] as const) {
				const value = profile[field];
				need(
					value === null || (value >= 0 && value <= 1),
					`${speakerField}.${key}.${field} must be within 0..1`,
				);
			}

			if (profile.model !== null && !(profile.model in catalog.models)) {
				errors.push(
					`${speakerField}.${key}.model "${profile.model}" is not in the catalog`,
				);
			}

			if (profile.emotion !== null && !(profile.emotion in catalog.emotions)) {
				errors.push(
					`${speakerField}.${key}.emotion "${profile.emotion}" is unknown`,
				);
			}

			speakers[key] = profile;
		}

		need(
			narrator in rawSpeakers,
			`${speakerField} must contain the narrator "${narrator}"`,
		);
	}

	const lines: PlanLine[] = [];
	const ids = new Set<string>();
	if (!Array.isArray(input.lines) || input.lines.length === 0) {
		errors.push('lines must be a non-empty array');
	} else {
		input.lines.forEach((raw, i) => {
			if (
				!isObject(raw) ||
				typeof raw.id !== 'string' ||
				typeof raw.scene !== 'string' ||
				typeof raw.text !== 'string'
			) {
				errors.push(`lines[${i}] needs string id, scene and text`);
				return;
			}

			need(!ids.has(raw.id), `lines[${i}].id "${raw.id}" is duplicated`);
			ids.add(raw.id);
			need(raw.text.trim().length > 0, `lines[${i}].text is empty`);
			for (const field of ['text', 'spoken'] as const) {
				const value = raw[field];
				if (
					typeof value === 'string' &&
					/\[(NHÁP|DRAFT|TODO)\]/iu.test(value)
				) {
					// Never pay to voice placeholder text from a scaffold.
					errors.push(
						`lines[${i}] (${raw.id}) is still a draft placeholder: "${value.slice(0, 40)}". Finish the script before voicing.`,
					);
					continue;
				}

				need(
					typeof value !== 'string' || !/[[\]<>]/.test(value),
					`lines[${i}].${field} must not contain [tags] or <ssml>; use "direction" or "emotion"`,
				);
			}

			const speaker = str(raw.speaker);
			need(
				speaker === null || (isObject(rawSpeakers) && speaker in rawSpeakers),
				`lines[${i}].speaker "${String(speaker)}" has no voice`,
			);
			const model = str(raw.model);
			need(
				model === null || model in catalog.models,
				`lines[${i}].model "${String(model)}" is not in the catalog`,
			);
			const emotion = str(raw.emotion);
			need(
				emotion === null || emotion in catalog.emotions,
				`lines[${i}].emotion "${String(emotion)}" is unknown (known: ${Object.keys(catalog.emotions).join(', ')})`,
			);
			lines.push({
				id: raw.id,
				scene: raw.scene,
				speaker,
				text: raw.text,
				spoken: str(raw.spoken),
				language: str(raw.language),
				model,
				emotion,
				direction: str(raw.direction),
			});
		});
	}

	let scenes: PlanScene[] | null = null;
	if (input.scenes !== undefined && input.scenes !== null) {
		if (!Array.isArray(input.scenes)) {
			errors.push('scenes must be an array');
		} else {
			const seen = new Set<string>();
			scenes = [];
			input.scenes.forEach((raw, i) => {
				if (!isObject(raw) || typeof raw.id !== 'string') {
					errors.push(`scenes[${i}] needs a string id`);
					return;
				}

				need(!seen.has(raw.id), `scenes[${i}].id "${raw.id}" is duplicated`);
				seen.add(raw.id);
				const mode = raw.mode ?? 'tts';
				need(
					mode === 'tts' || mode === 'dialogue',
					`scenes[${i}].mode must be tts or dialogue`,
				);
				const frames = num(raw.frames);
				const tailFrames = num(raw.tailFrames);
				const voiced = lines.some((l) => l.scene === raw.id);
				need(
					voiced || (frames !== null && Number.isInteger(frames) && frames > 0),
					`scenes[${i}] "${raw.id}" has no lines, so it needs integer frames > 0 (silent card)`,
				);
				need(
					tailFrames === null ||
						(Number.isInteger(tailFrames) && tailFrames >= 0),
					`scenes[${i}].tailFrames must be an integer >= 0`,
				);
				(scenes as PlanScene[]).push({
					id: raw.id,
					mode: mode === 'dialogue' ? 'dialogue' : 'tts',
					frames: voiced ? null : frames,
					tailFrames,
				});
			});
			for (const line of lines) {
				need(
					seen.has(line.scene),
					`line ${line.id}: scene "${line.scene}" is not listed in scenes`,
				);
			}
		}
	}

	const dictionaries = Array.isArray(input.dictionaries)
		? (input.dictionaries as PronunciationLocator[])
		: [];
	need(
		dictionaries.length <= 3,
		'at most 3 pronunciation dictionaries per request',
	);

	const lexicons: Lexicon[] = [];
	if (Array.isArray(input.lexicons)) {
		input.lexicons.forEach((entry, i) => {
			try {
				if (typeof entry === 'string') {
					if (baseDir === null) {
						throw new Error('file lexicons need a plan file location');
					}

					const file = path.resolve(baseDir, entry);
					lexicons.push(
						parseLexicon(JSON.parse(readFileSync(file, 'utf8')), entry),
					);
				} else {
					lexicons.push(parseLexicon(entry, `lexicons[${i}]`));
				}
			} catch (err) {
				errors.push(`lexicons[${i}]: ${(err as Error).message}`);
			}
		});
	}

	let textRules: TextRule[] = [];
	try {
		textRules = parseTextRules(input.textRules);
	} catch (err) {
		errors.push((err as Error).message);
	}

	if (errors.length > 0) {
		throw new Error(`Invalid audio plan:\n- ${errors.join('\n- ')}`);
	}

	return {
		schema: schema as 1 | 2,
		episode: input.episode as string,
		language,
		stage,
		outputFormat: format as string,
		budgetCredits: input.budgetCredits as number,
		narrator,
		speakers,
		dictionaries,
		lexicons,
		textRules,
		autoEmotion:
			typeof input.autoEmotion === 'boolean' ? input.autoEmotion : null,
		chunkChars:
			typeof input.chunkChars === 'number' && input.chunkChars >= 200
				? input.chunkChars
				: null,
		lines,
		scenes,
	};
};

export const loadAudioPlan = (file: string, catalog: Catalog): AudioPlan =>
	parseAudioPlan(
		JSON.parse(readFileSync(file, 'utf8')),
		catalog,
		path.dirname(path.resolve(file)),
	);
