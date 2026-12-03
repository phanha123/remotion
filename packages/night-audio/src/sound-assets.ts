import {randomUUID} from 'node:crypto';
import {mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import type {AudioCache, CacheKind} from './cache';
import {type Catalog, outputExtension} from './catalog';
import type {Client} from './client';
import {probeDuration, type Tools} from './conform';
import {fingerprint, sha256} from './fingerprint';
import type {Ledger, SpendGuard} from './ledger';
import {measureLoudness} from './loudness';
import type {SoundAsset, SoundPlan} from './sound-plan';
import {runTool} from './tools';

export type AssetFile = {
	id: string;
	kind: SoundAsset['kind'];
	source: SoundAsset['source'];
	fingerprint: string;
	path: string;
	durationSeconds: number;
	lufs: number;
	truePeak: number;
	loop: boolean;
	// true = nothing was generated or bought for this run
	cached: boolean;
};

type AssetExtra = {
	tags: string[];
	source: string;
	lufs: number | null;
	truePeak: number | null;
	prompt: string | null;
	recipe: string | null;
	license: string | null;
	loop: boolean;
};

const cacheKind = (kind: SoundAsset['kind']): CacheKind => kind;

export type ElevenLabsSoundRequest = {
	path: string;
	query: Record<string, string>;
	body: Record<string, unknown>;
	model: string;
	// seconds of audio requested, for pricing (null = decided by the API)
	seconds: number | null;
	fingerprint: string;
};

export const elevenLabsRequest = (
	asset: SoundAsset,
	catalog: Catalog,
): ElevenLabsSoundRequest => {
	const policy = catalog.policy.sound;
	const query = {output_format: policy.outputFormat};
	if (asset.kind === 'music') {
		const musicModel = policy.models.music;
		const musicBody: Record<string, unknown> = {
			model_id: musicModel,
			force_instrumental: asset.instrumental,
		};
		if (asset.compositionPlan !== null) {
			musicBody.composition_plan = asset.compositionPlan;
			if (asset.seed !== null) {
				musicBody.seed = asset.seed;
			}
		} else {
			musicBody.prompt = asset.prompt;
			musicBody.music_length_ms = Math.round(
				(asset.durationSeconds ?? 0) * 1000,
			);
		}

		const musicPath = '/v1/music';
		return {
			path: musicPath,
			query,
			body: musicBody,
			model: musicModel,
			seconds: asset.durationSeconds,
			fingerprint: fingerprint('music', {
				path: musicPath,
				query,
				body: musicBody,
			}),
		};
	}

	const model = policy.models.sfx;
	const body: Record<string, unknown> = {
		text: asset.prompt,
		model_id: model,
		prompt_influence: asset.promptInfluence ?? policy.promptInfluence,
		loop: asset.loop,
	};
	if (asset.durationSeconds !== null) {
		body.duration_seconds = asset.durationSeconds;
	}

	const p = '/v1/sound-generation';
	return {
		path: p,
		query,
		body,
		model,
		seconds: asset.durationSeconds,
		fingerprint: fingerprint(asset.kind, {path: p, query, body}),
	};
};

export const proceduralFingerprint = (asset: SoundAsset, catalog: Catalog) =>
	fingerprint(asset.kind, {
		procedural: catalog.procedural[asset.recipe as string].graph,
		seconds: asset.durationSeconds,
		stem: catalog.policy.sound.stem,
	});

// Newest library entry of this kind carrying every requested tag.
export const searchLibrary = (
	cache: AudioCache,
	kind: SoundAsset['kind'],
	tags: string[],
) => {
	const wanted = tags.map((t) => t.toLowerCase());
	return cache
		.list(cacheKind(kind))
		.map((fp) => cache.get(cacheKind(kind), fp))
		.filter((hit) => {
			const extra = hit?.meta.extra as AssetExtra | null | undefined;
			const have = (extra?.tags ?? []).map((t) => t.toLowerCase());
			return hit?.audioPath && wanted.every((t) => have.includes(t));
		})
		.sort((a, b) =>
			(b?.meta.createdAt ?? '').localeCompare(a?.meta.createdAt ?? ''),
		)[0];
};

export type SoundEstimate = {
	assets: {
		id: string;
		source: string;
		cached: boolean;
		credits: number | null;
		model: string | null;
	}[];
	credits: number | null;
	budgetCredits: number;
	withinBudget: boolean | null;
	warnings: string[];
};

// Free: what preparing the assets would cost. Only uncached ElevenLabs assets
// cost anything; procedural, file and library assets are free.
export const estimateSound = (
	plan: SoundPlan,
	catalog: Catalog,
	cache: AudioCache,
): SoundEstimate => {
	const warnings: string[] = [];
	const assets = Object.values(plan.assets).map((asset) => {
		if (asset.source !== 'elevenlabs') {
			const available =
				asset.source === 'library'
					? Boolean(searchLibrary(cache, asset.kind, asset.tags))
					: asset.source === 'procedural'
						? Boolean(
								cache.get(
									cacheKind(asset.kind),
									proceduralFingerprint(asset, catalog),
								),
							)
						: false;
			if (asset.source === 'library' && !available) {
				warnings.push(
					`${asset.id}: nothing in the library has tags ${asset.tags.join(', ')}`,
				);
			}

			return {
				id: asset.id,
				source: asset.source,
				cached: available,
				credits: 0,
				model: null,
			};
		}

		const request = elevenLabsRequest(asset, catalog);
		const cached = Boolean(
			cache.get(cacheKind(asset.kind), request.fingerprint),
		);
		const rate = catalog.rate(request.model).creditsPerSecond;
		const credits = cached
			? 0
			: rate === null || request.seconds === null
				? null
				: Math.ceil(rate * request.seconds);
		if (!cached && credits === null) {
			warnings.push(
				`${asset.id}: ${request.model} has no credit rate on the ${catalog.tier} tier (${catalog.rate(request.model).basis}); generating needs --allow-unpriced`,
			);
		}

		return {
			id: asset.id,
			source: asset.source,
			cached,
			credits,
			model: request.model,
		};
	});
	const unknown = assets.some((a) => a.credits === null);
	const total = unknown
		? null
		: assets.reduce((n, a) => n + (a.credits ?? 0), 0);
	return {
		assets,
		credits: total,
		budgetCredits: plan.budgetCredits,
		withinBudget: total === null ? null : total <= plan.budgetCredits,
		warnings,
	};
};

const tmpFile = (cache: AudioCache, ext: string) => {
	const dir = path.join(cache.dir, 'tmp');
	mkdirSync(dir, {recursive: true});
	return path.join(dir, `${randomUUID()}.${ext}`);
};

const measure = (file: string, tools: Tools) => {
	const l = measureLoudness(file, tools.ffmpeg);
	return {
		duration: probeDuration(file, tools.ffprobe),
		lufs: l.integrated,
		truePeak: l.truePeak,
	};
};

export type PaidDeps = {client: Client; guard: SpendGuard; ledger: Ledger};

// Turn every asset of the plan into a local, measured audio file. Paid
// generation only happens when `paid` is given (i.e. --confirm-spend).
export const prepareAssets = async ({
	plan,
	catalog,
	cache,
	tools,
	paid,
}: {
	plan: SoundPlan;
	catalog: Catalog;
	cache: AudioCache;
	tools: Tools;
	paid: PaidDeps | null;
}): Promise<Record<string, AssetFile>> => {
	const out: Record<string, AssetFile> = {};
	const store = ({
		asset,
		fp,
		bytes,
		ext,
		extra,
		request,
		meta,
	}: {
		asset: SoundAsset;
		fp: string;
		bytes: Uint8Array;
		ext: string;
		extra: Omit<AssetExtra, 'lufs' | 'truePeak'>;
		request: unknown;
		meta: {
			requestId: string | null;
			characterCost: number | null;
			model: string;
		};
	}) => {
		const temporary = tmpFile(cache, ext);
		writeFileSync(temporary, bytes);
		try {
			const m = measure(temporary, tools);
			const hit = cache.put(
				{
					kind: cacheKind(asset.kind),
					fingerprint: fp,
					ext,
					model: meta.model,
					requestId: meta.requestId,
					characterCost: meta.characterCost,
					durationSeconds: m.duration,
					request,
					alignment: null,
					extra: {
						...extra,
						lufs: Number.isFinite(m.lufs) ? m.lufs : null,
						truePeak: Number.isFinite(m.truePeak) ? m.truePeak : null,
					},
				},
				bytes,
			);
			return {hit, duration: m.duration, lufs: m.lufs};
		} finally {
			rmSync(temporary, {force: true});
		}
	};

	const fromHit = (
		asset: SoundAsset,
		fp: string,
		cached: boolean,
	): AssetFile => {
		const hit = cache.get(cacheKind(asset.kind), fp);
		if (!hit?.audioPath) {
			throw new Error(
				`Asset ${asset.id}: cache entry ${fp.slice(0, 12)} is missing.`,
			);
		}

		const extra = hit.meta.extra as AssetExtra | null;
		const peak =
			extra?.truePeak ?? measureLoudness(hit.audioPath, tools.ffmpeg).truePeak;
		return {
			id: asset.id,
			kind: asset.kind,
			source: asset.source,
			fingerprint: fp,
			path: hit.audioPath,
			durationSeconds:
				hit.meta.durationSeconds ?? probeDuration(hit.audioPath, tools.ffprobe),
			lufs: extra?.lufs ?? -Infinity,
			truePeak: peak,
			loop: asset.loop || Boolean(extra?.loop),
			cached,
		};
	};

	const missingPaid: string[] = [];
	for (const asset of Object.values(plan.assets)) {
		if (asset.source === 'procedural') {
			const fp = proceduralFingerprint(asset, catalog);
			if (!cache.get(cacheKind(asset.kind), fp)) {
				const recipe = catalog.procedural[asset.recipe as string];
				const d = asset.durationSeconds as number;
				const {stem} = catalog.policy.sound;
				const fade = Math.min(0.005, d / 4);
				const temporary = tmpFile(cache, 'wav');
				try {
					runTool(
						tools.ffmpeg,
						[
							'-hide_banner',
							'-loglevel',
							'error',
							'-nostdin',
							'-y',
							'-f',
							'lavfi',
							'-i',
							recipe.graph.replaceAll('{d}', String(d)),
							'-t',
							String(d),
							'-af',
							`afade=t=in:d=${fade},afade=t=out:st=${Math.max(0, d - fade)}:d=${fade}`,
							'-ar',
							String(stem.sampleRate),
							'-ac',
							String(stem.channels),
							'-c:a',
							stem.codec,
							temporary,
						],
						{capture: false},
					);
					store({
						asset,
						fp,
						bytes: new Uint8Array(readFileSync(temporary)),
						ext: 'wav',
						extra: {
							tags: [...recipe.tags, ...asset.tags],
							source: 'procedural',
							prompt: null,
							recipe: asset.recipe,
							license: 'generated locally',
							loop: true,
						},
						request: {recipe: asset.recipe, seconds: d},
						meta: {requestId: null, characterCost: null, model: 'procedural'},
					});
				} finally {
					rmSync(temporary, {force: true});
				}

				out[asset.id] = {...fromHit(asset, fp, false), loop: true};
			} else {
				out[asset.id] = {...fromHit(asset, fp, true), loop: true};
			}

			continue;
		}

		if (asset.source === 'file') {
			const file = path.resolve(
				plan.baseDir ?? process.cwd(),
				asset.path as string,
			);
			const bytes = new Uint8Array(readFileSync(file));
			const fp = fingerprint(asset.kind, {file: sha256(bytes)});
			const known = Boolean(cache.get(cacheKind(asset.kind), fp));
			if (!known) {
				store({
					asset,
					fp,
					bytes,
					ext: path.extname(file).slice(1).toLowerCase() || 'wav',
					extra: {
						tags: asset.tags,
						source: 'file',
						prompt: null,
						recipe: null,
						license: asset.license,
						loop: asset.loop,
					},
					request: {file: path.basename(file)},
					meta: {requestId: null, characterCost: null, model: 'file'},
				});
			}

			out[asset.id] = fromHit(asset, fp, known);
			continue;
		}

		if (asset.source === 'library') {
			const hit = searchLibrary(cache, asset.kind, asset.tags);
			if (!hit) {
				throw new Error(
					`Asset ${asset.id}: no ${asset.kind} in the library tagged ${asset.tags.join(', ')}.`,
				);
			}

			out[asset.id] = fromHit(asset, hit.meta.fingerprint, true);
			continue;
		}

		const request = elevenLabsRequest(asset, catalog);
		if (cache.get(cacheKind(asset.kind), request.fingerprint)) {
			out[asset.id] = fromHit(asset, request.fingerprint, true);
			paid?.ledger.append({
				at: new Date().toISOString(),
				episode: plan.episode,
				kind: asset.kind,
				model: request.model,
				fingerprint: request.fingerprint,
				chars: 0,
				seconds: request.seconds,
				estimatedCredits: 0,
				actualCredits: null,
				requestId: null,
				cached: true,
			});
			continue;
		}

		if (paid === null) {
			missingPaid.push(asset.id);
			continue;
		}

		const rate = catalog.rate(request.model).creditsPerSecond;
		const estimated =
			rate === null || request.seconds === null ? null : rate * request.seconds;
		// Some APIs (Music) send no character-cost header: read the free
		// subscription counter before and after to learn the real cost.
		const usage = async () => {
			try {
				const sub = (await paid.client.get('/v1/user/subscription')) as {
					character_count?: unknown;
				};
				return typeof sub.character_count === 'number'
					? sub.character_count
					: null;
			} catch {
				return null;
			}
		};

		const before = catalog.policy.sound.costFromSubscription
			? await usage()
			: null;
		const result = await paid.client.post({
			path: request.path,
			query: request.query,
			body: request.body,
			form: null,
			group: catalog.getModel(request.model).group,
			expect: 'audio',
			estimatedCredits: estimated,
			label: `${asset.kind} ${asset.id} (${request.seconds ?? 'auto'}s)`,
			guard: paid.guard,
		});
		if (!result.audio || result.audio.length === 0) {
			throw new Error(`ElevenLabs returned no audio for ${asset.id}.`);
		}

		let actual = result.characterCost;
		if (actual === null && before !== null) {
			const after = await usage();
			if (after !== null && after >= before) {
				actual = after - before;
				paid.guard.settle(estimated, actual);
			}
		}

		const stored = store({
			asset,
			fp: request.fingerprint,
			bytes: result.audio,
			ext: outputExtension(request.query.output_format),
			extra: {
				tags: asset.tags,
				source: 'elevenlabs',
				prompt: asset.prompt,
				recipe: null,
				license: 'ElevenLabs paid plan (commercial use)',
				loop: asset.loop,
			},
			request: {path: request.path, query: request.query, body: request.body},
			meta: {
				requestId: result.requestId,
				characterCost: actual,
				model: request.model,
			},
		});
		paid.ledger.append({
			at: new Date().toISOString(),
			episode: plan.episode,
			kind: asset.kind,
			model: request.model,
			fingerprint: request.fingerprint,
			chars: 0,
			seconds: stored.duration,
			estimatedCredits: estimated ?? 0,
			actualCredits: actual,
			requestId: result.requestId,
			cached: false,
		});
		out[asset.id] = fromHit(asset, request.fingerprint, false);
	}

	if (missingPaid.length > 0) {
		throw new Error(
			`ElevenLabs assets not generated yet: ${missingPaid.join(', ')}. Run "sound-estimate", get approval, then "sound-generate --confirm-spend".`,
		);
	}

	return out;
};
