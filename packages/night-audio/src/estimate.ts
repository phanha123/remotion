import type {AudioCache} from './cache';
import type {Catalog} from './catalog';
import type {LedgerEntry} from './ledger';
import type {AudioPlan} from './plan';
import {buildTtsChunks} from './tts-request';

export type ModelEstimate = {
	chars: number;
	// null when the price of this model is unknown on the tier
	credits: number | null;
	measuredRate: boolean;
	calibration: number | null;
};

export type Estimate = {
	episode: string;
	requests: number;
	cachedRequests: number;
	totalChars: number;
	billableChars: number;
	// null if any billable model has no known rate
	estimatedCredits: number | null;
	budgetCredits: number;
	withinBudget: boolean | null;
	byModel: Record<string, ModelEstimate>;
	languages: Record<string, number>;
	chunks: {
		fingerprint: string;
		scene: string;
		speaker: string;
		language: string;
		model: string;
		lines: number;
		chars: number;
		cached: boolean;
		credits: number | null;
	}[];
	warnings: string[];
};

const MIN_CALIBRATION_SAMPLES = 3;

// actual/estimated ratio per model, learned from the ledger once there are
// enough paid requests with a character-cost header.
export const calibrationFromLedger = (entries: LedgerEntry[]) => {
	const byModel: Record<
		string,
		{actual: number; estimated: number; n: number}
	> = {};
	for (const e of entries) {
		if (e.cached || e.actualCredits === null || !(e.estimatedCredits > 0)) {
			continue;
		}

		byModel[e.model] ??= {actual: 0, estimated: 0, n: 0};
		byModel[e.model].actual += e.actualCredits;
		byModel[e.model].estimated += e.estimatedCredits;
		byModel[e.model].n++;
	}

	return Object.fromEntries(
		Object.entries(byModel)
			.filter(([, v]) => v.n >= MIN_CALIBRATION_SAMPLES)
			.map(([k, v]) => [k, v.actual / v.estimated]),
	) as Record<string, number>;
};

// Credits for one TTS request, or null if the model's price is unknown.
export const ttsCredits = (
	catalog: Catalog,
	model: string,
	chars: number,
	calibration: Record<string, number>,
): number | null => {
	const rate = catalog.rate(model).creditsPerChar;
	return rate === null ? null : chars * rate * (calibration[model] ?? 1);
};

// Free: no network. Counts what a `generate` run would send, minus what is
// already in the content-addressed cache.
export const estimatePlan = (
	plan: AudioPlan,
	catalog: Catalog,
	cache: AudioCache,
	ledger: LedgerEntry[],
): Estimate => {
	const calibration = calibrationFromLedger(ledger);
	const chunks = buildTtsChunks(plan, catalog);
	const warnings = [...new Set(chunks.flatMap((c) => c.warnings))];
	const byModel: Estimate['byModel'] = {};
	const languages: Record<string, number> = {};
	const rows = chunks.map((chunk) => {
		const cached = cache.get(chunk.cacheKind, chunk.fingerprint) !== null;
		const credits = cached
			? 0
			: ttsCredits(catalog, chunk.model, chunk.chars, calibration);
		languages[chunk.language] = (languages[chunk.language] ?? 0) + chunk.chars;
		if (!cached) {
			const rate = catalog.rate(chunk.model);
			byModel[chunk.model] ??= {
				chars: 0,
				credits: 0,
				measuredRate: rate.measured,
				calibration: calibration[chunk.model] ?? null,
			};
			const entry = byModel[chunk.model];
			entry.chars += chunk.chars;
			entry.credits =
				entry.credits === null || credits === null
					? null
					: entry.credits + credits;
		}

		return {
			fingerprint: chunk.fingerprint,
			scene: chunk.scene,
			speaker: chunk.speaker,
			language: chunk.language,
			model: chunk.model,
			lines: chunk.lineIds.length,
			chars: chunk.chars,
			cached,
			credits: credits === null ? null : Math.ceil(credits),
		};
	});

	for (const [model, value] of Object.entries(byModel)) {
		if (value.credits === null) {
			warnings.push(
				`${model}: no credit rate on the ${catalog.tier} tier (${catalog.rate(model).basis}); estimate incomplete`,
			);
		} else {
			value.credits = Math.ceil(value.credits);
			if (!value.measuredRate && value.calibration === null) {
				warnings.push(
					`${model}: rate not yet measured (${catalog.rate(model).basis}); first paid run will calibrate it`,
				);
			}
		}
	}

	const unknown = Object.values(byModel).some((m) => m.credits === null);
	const estimatedCredits = unknown
		? null
		: Object.values(byModel).reduce((sum, m) => sum + (m.credits ?? 0), 0);

	return {
		episode: plan.episode,
		requests: rows.length,
		cachedRequests: rows.filter((r) => r.cached).length,
		totalChars: rows.reduce((sum, r) => sum + r.chars, 0),
		billableChars: rows
			.filter((r) => !r.cached)
			.reduce((sum, r) => sum + r.chars, 0),
		estimatedCredits,
		budgetCredits: plan.budgetCredits,
		withinBudget:
			estimatedCredits === null ? null : estimatedCredits <= plan.budgetCredits,
		byModel,
		languages,
		chunks: rows,
		warnings,
	};
};
