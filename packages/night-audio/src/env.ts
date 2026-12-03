import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';

// packages/night-audio/src -> repository root
export const REPO_ROOT = path.resolve(import.meta.dir, '../../..');
export const DEFAULT_CACHE_DIR = path.join(REPO_ROOT, 'out/audio-cache');
export const LEGACY_CACHE_DIR = path.join(
	REPO_ROOT,
	'out/voiceover/elevenlabs',
);

// Minimal .env parser. Never overrides variables that are already set and
// never logs values.
export const parseEnvFile = (contents: string): Record<string, string> => {
	const result: Record<string, string> = {};
	for (const raw of contents.split(/\r?\n/)) {
		const line = raw.trim();
		if (!line || line.startsWith('#')) {
			continue;
		}

		const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(
			line,
		);
		if (!match) {
			continue;
		}

		let value = match[2].trim();
		if (
			(value.startsWith('"') && value.endsWith('"')) ||
			(value.startsWith("'") && value.endsWith("'"))
		) {
			value = value.slice(1, -1);
		} else {
			value = value.replace(/\s+#.*$/, '');
		}

		result[match[1]] = value;
	}

	return result;
};

export const loadEnv = (
	file = path.join(REPO_ROOT, '.env'),
	target: Record<string, string | undefined> = process.env,
) => {
	if (!existsSync(file)) {
		return;
	}

	const parsed = parseEnvFile(readFileSync(file, 'utf8'));
	for (const [key, value] of Object.entries(parsed)) {
		if (target[key] === undefined) {
			target[key] = value;
		}
	}
};

export const getApiKey = (
	env: Record<string, string | undefined> = process.env,
): string => {
	const key = env.ELEVENLABS_API_KEY?.trim();
	if (!key) {
		throw new Error(
			'Set ELEVENLABS_API_KEY in the repository-root .env. Never paste keys into chat, code or public/.',
		);
	}

	return key;
};

const secrets = new Set<string>();

export const registerSecret = (value: string) => {
	if (value.length >= 8) {
		secrets.add(value);
	}
};

// Remove anything that looks like an ElevenLabs key before text reaches a log,
// error message, manifest or ledger.
export const redact = (text: string): string => {
	let out = text.replace(/sk_[A-Za-z0-9]{8,}/g, 'sk_***');
	for (const secret of secrets) {
		out = out.split(secret).join('***');
	}

	return out;
};
