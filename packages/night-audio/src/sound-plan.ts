import {readFileSync} from 'node:fs';
import path from 'node:path';
import type {Catalog} from './catalog';

// Sound plan (music, ambience, SFX) for one episode. Assets say WHERE audio
// comes from; cues say WHEN it plays, anchored to scenes or narration lines.
//
// Hybrid sourcing, cheapest first:
//   procedural  ffmpeg recipe from data/procedural.json (free, offline)
//   file        a local file you own (free); imported into the library
//   library     reuse anything already in the cache by tags (free)
//   elevenlabs  Sound Effects / Music API (paid, gated, cached forever)

export type AssetKind = 'music' | 'ambience' | 'sfx';
export type AssetSource = 'procedural' | 'file' | 'library' | 'elevenlabs';

export type SoundAsset = {
	id: string;
	kind: AssetKind;
	source: AssetSource;
	recipe: string | null;
	prompt: string | null;
	compositionPlan: unknown;
	path: string | null;
	durationSeconds: number | null;
	loop: boolean;
	instrumental: boolean;
	promptInfluence: number | null;
	seed: number | null;
	tags: string[];
	license: string | null;
};

export type Anchor = {
	scene: string | null;
	line: string | null;
	edge: 'start' | 'end';
	offsetMs: number;
};

export type Cue = {
	id: string;
	asset: string;
	bus: string | null;
	at: Anchor;
	// null: sfx -> asset length; music/ambience -> end of the `at` scene
	until: Anchor | null;
	gainDb: number;
	fadeInMs: number | null;
	fadeOutMs: number | null;
	loop: boolean | null;
	duck: boolean | null;
};

export type SoundPlan = {
	schema: 1;
	episode: string;
	budgetCredits: number;
	assets: Record<string, SoundAsset>;
	cues: Cue[];
	baseDir: string | null;
};

const isObject = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown) =>
	typeof v === 'string' && v.trim() ? v.trim() : null;
const num = (v: unknown) =>
	typeof v === 'number' && Number.isFinite(v) ? v : null;

const parseAnchor = (
	raw: unknown,
	where: string,
	errors: string[],
): Anchor | null => {
	if (!isObject(raw)) {
		errors.push(
			`${where} must be an object like {"scene":"s1"} or {"line":"l1","edge":"end"}`,
		);
		return null;
	}

	const scene = str(raw.scene);
	const line = str(raw.line);
	if ((scene === null) === (line === null)) {
		errors.push(`${where} needs exactly one of scene or line`);
	}

	const edge = raw.edge ?? 'start';
	if (edge !== 'start' && edge !== 'end') {
		errors.push(`${where}.edge must be "start" or "end"`);
	}

	return {
		scene,
		line,
		edge: edge === 'end' ? 'end' : 'start',
		offsetMs: num(raw.offsetMs) ?? 0,
	};
};

export const parseSoundPlan = (
	input: unknown,
	catalog: Catalog,
	baseDir: string | null,
): SoundPlan => {
	const errors: string[] = [];
	const need = (ok: boolean, m: string) => {
		if (!ok) {
			errors.push(m);
		}
	};

	if (!isObject(input)) {
		throw new Error('Sound plan must be a JSON object.');
	}

	need(input.schema === 1, 'schema must be 1');
	need(
		typeof input.episode === 'string' && /^[a-z0-9-]+$/.test(input.episode),
		'episode must be a kebab-case slug',
	);
	need(
		typeof input.budgetCredits === 'number' && input.budgetCredits >= 0,
		'budgetCredits must be a number >= 0',
	);
	const policy = catalog.policy.sound;
	const assets: Record<string, SoundAsset> = {};
	if (!isObject(input.assets)) {
		errors.push('assets must be an object keyed by asset id');
	} else {
		for (const [id, raw] of Object.entries(input.assets)) {
			const at = `assets.${id}`;
			if (!isObject(raw)) {
				errors.push(`${at} must be an object`);
				continue;
			}

			const {kind} = raw;
			const {source} = raw;
			if (kind !== 'music' && kind !== 'ambience' && kind !== 'sfx') {
				errors.push(`${at}.kind must be music, ambience or sfx`);
				continue;
			}

			if (
				!['procedural', 'file', 'library', 'elevenlabs'].includes(
					String(source),
				)
			) {
				errors.push(
					`${at}.source must be procedural, file, library or elevenlabs`,
				);
				continue;
			}

			const asset: SoundAsset = {
				id,
				kind,
				source: source as AssetSource,
				recipe: str(raw.recipe),
				prompt: str(raw.prompt),
				compositionPlan: raw.compositionPlan ?? null,
				path: str(raw.path),
				durationSeconds: num(raw.durationSeconds),
				loop: raw.loop === true,
				instrumental: raw.instrumental !== false,
				promptInfluence: num(raw.promptInfluence),
				seed: num(raw.seed),
				tags: Array.isArray(raw.tags)
					? raw.tags.filter((t): t is string => typeof t === 'string')
					: [],
				license: str(raw.license),
			};
			if (asset.source === 'procedural') {
				need(
					asset.recipe !== null && asset.recipe in catalog.procedural,
					`${at}.recipe must be one of ${Object.keys(catalog.procedural).join(', ')}`,
				);
				need(
					asset.durationSeconds !== null && asset.durationSeconds > 0,
					`${at}.durationSeconds is required`,
				);
			}

			if (asset.source === 'file') {
				need(asset.path !== null, `${at}.path is required`);
			}

			if (asset.source === 'library') {
				need(
					asset.tags.length > 0,
					`${at}.tags are required to search the library`,
				);
			}

			if (asset.source === 'elevenlabs') {
				if (asset.kind === 'music') {
					need(
						asset.prompt !== null || asset.compositionPlan !== null,
						`${at} needs prompt or compositionPlan`,
					);
					need(
						!(asset.prompt !== null && asset.compositionPlan !== null),
						`${at}: prompt and compositionPlan are mutually exclusive`,
					);
					if (asset.compositionPlan === null) {
						const ms = (asset.durationSeconds ?? 0) * 1000;
						need(
							ms >= policy.musicMs.min && ms <= policy.musicMs.max,
							`${at}.durationSeconds must be ${policy.musicMs.min / 1000}..${policy.musicMs.max / 1000}`,
						);
					}

					need(
						asset.seed === null || asset.compositionPlan !== null,
						`${at}.seed only applies with a compositionPlan (API rule)`,
					);
				} else {
					need(asset.prompt !== null, `${at}.prompt is required`);
					const d = asset.durationSeconds;
					need(
						d === null ||
							(d >= policy.sfxSeconds.min && d <= policy.sfxSeconds.max),
						`${at}.durationSeconds must be ${policy.sfxSeconds.min}..${policy.sfxSeconds.max} or omitted`,
					);
				}

				need(
					asset.promptInfluence === null ||
						(asset.promptInfluence >= 0 && asset.promptInfluence <= 1),
					`${at}.promptInfluence must be 0..1`,
				);
			}

			assets[id] = asset;
		}
	}

	const cues: Cue[] = [];
	const ids = new Set<string>();
	if (!Array.isArray(input.cues)) {
		errors.push('cues must be an array');
	} else {
		input.cues.forEach((raw, i) => {
			const at = `cues[${i}]`;
			if (!isObject(raw) || typeof raw.asset !== 'string') {
				errors.push(`${at} needs an asset id`);
				return;
			}

			const id = str(raw.id) ?? `cue-${i}`;
			need(!ids.has(id), `${at}.id "${id}" is duplicated`);
			ids.add(id);
			need(raw.asset in assets, `${at}.asset "${raw.asset}" is not defined`);
			const bus = str(raw.bus);
			need(
				bus === null || bus in policy.buses,
				`${at}.bus must be one of ${Object.keys(policy.buses).join(', ')}`,
			);
			const anchor = parseAnchor(raw.at, `${at}.at`, errors);
			const until =
				raw.until === undefined || raw.until === null
					? null
					: parseAnchor(raw.until, `${at}.until`, errors);
			if (!anchor) {
				return;
			}

			cues.push({
				id,
				asset: raw.asset,
				bus,
				at: anchor,
				until,
				gainDb: num(raw.gainDb) ?? 0,
				fadeInMs: num(raw.fadeInMs),
				fadeOutMs: num(raw.fadeOutMs),
				loop: typeof raw.loop === 'boolean' ? raw.loop : null,
				duck: typeof raw.duck === 'boolean' ? raw.duck : null,
			});
		});
	}

	if (errors.length > 0) {
		throw new Error(`Invalid sound plan:\n- ${errors.join('\n- ')}`);
	}

	return {
		schema: 1,
		episode: input.episode as string,
		budgetCredits: input.budgetCredits as number,
		assets,
		cues,
		baseDir,
	};
};

export const loadSoundPlan = (file: string, catalog: Catalog): SoundPlan =>
	parseSoundPlan(
		JSON.parse(readFileSync(file, 'utf8')),
		catalog,
		path.dirname(path.resolve(file)),
	);
