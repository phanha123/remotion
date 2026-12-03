import {appendFileSync, existsSync, mkdirSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {redact} from './env';

export type LedgerEntry = {
	at: string;
	episode: string | null;
	kind: string;
	model: string;
	fingerprint: string;
	chars: number;
	seconds: number | null;
	// 0 when the price was unknown at request time
	estimatedCredits: number;
	// From the `character-cost` response header; null when cached or unknown.
	actualCredits: number | null;
	requestId: string | null;
	cached: boolean;
};

export type Ledger = {
	file: string;
	append: (entry: LedgerEntry) => void;
	read: () => LedgerEntry[];
};

export const createLedger = (file: string): Ledger => ({
	file,
	append: (entry) => {
		mkdirSync(path.dirname(file), {recursive: true});
		appendFileSync(file, redact(JSON.stringify(entry)) + '\n');
	},
	read: () => {
		if (!existsSync(file)) {
			return [];
		}

		return readFileSync(file, 'utf8')
			.split(/\r?\n/)
			.filter(Boolean)
			.map((line) => JSON.parse(line) as LedgerEntry);
	},
});

export const summarizeLedger = (
	entries: LedgerEntry[],
	episode: string | null,
) => {
	const scoped =
		episode === null ? entries : entries.filter((e) => e.episode === episode);
	const paid = scoped.filter((e) => !e.cached);
	const credits = paid.reduce(
		(sum, e) => sum + (e.actualCredits ?? e.estimatedCredits),
		0,
	);
	const estimatedOfMeasured = paid
		.filter((e) => e.actualCredits !== null)
		.reduce((sum, e) => sum + e.estimatedCredits, 0);
	const measured = paid
		.filter((e) => e.actualCredits !== null)
		.reduce((sum, e) => sum + (e.actualCredits ?? 0), 0);
	return {
		requests: scoped.length,
		paidRequests: paid.length,
		cacheHits: scoped.length - paid.length,
		chars: paid.reduce((sum, e) => sum + e.chars, 0),
		credits: Math.round(credits),
		// >1 means the estimator under-predicts and should be recalibrated.
		actualVsEstimate:
			estimatedOfMeasured > 0
				? Number((measured / estimatedOfMeasured).toFixed(3))
				: null,
	};
};

// Every paid request must pass through a SpendGuard. A guard created without
// explicit confirmation refuses all spending, so a forgotten flag can only
// ever fail closed.
export type SpendGuard = {
	// credits = null: the price is unknown (e.g. STT on a tier without a rate)
	reserve: (credits: number | null, label: string) => void;
	settle: (reserved: number | null, actual: number | null) => void;
	spent: () => number;
	remaining: () => number;
};

export const createSpendGuard = ({
	confirmed,
	budgetCredits,
	allowUnpriced,
}: {
	confirmed: boolean;
	budgetCredits: number;
	allowUnpriced: boolean;
}): SpendGuard => {
	let committed = 0;
	return {
		reserve: (credits, label) => {
			const shown = credits === null ? 'unknown' : `~${Math.ceil(credits)}`;
			if (!confirmed) {
				throw new Error(
					`Refusing paid request "${label}" (${shown} credits): spending was not confirmed. Re-run with --confirm-spend after the user approves this exact step.`,
				);
			}

			if (credits === null && !allowUnpriced) {
				throw new Error(
					`Refusing paid request "${label}": its credit price is unknown on this tier. Add a measured rate to the config, or pass --allow-unpriced to accept the cost reported by ElevenLabs afterwards.`,
				);
			}

			if (committed + (credits ?? 0) > budgetCredits) {
				throw new Error(
					`Refusing paid request "${label}": ${shown} credits would exceed the budget (${Math.ceil(committed)}/${budgetCredits} already committed). Nothing was sent.`,
				);
			}

			committed += credits ?? 0;
		},
		settle: (reserved, actual) => {
			if (actual !== null) {
				committed += actual - (reserved ?? 0);
			}
		},
		spent: () => committed,
		remaining: () => budgetCredits - committed,
	};
};

export const NO_SPEND: SpendGuard = createSpendGuard({
	confirmed: false,
	budgetCredits: 0,
	allowUnpriced: false,
});
