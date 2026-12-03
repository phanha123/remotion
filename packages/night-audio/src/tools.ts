import {execFileSync, spawnSync} from 'node:child_process';
import path from 'node:path';

// The only place the engine starts subprocesses. Every child gets:
//  - an environment without secrets (API keys, tokens),
//  - HTTP(S)/ALL proxies pointed at a closed local port, so proxy-aware
//    clients (bun fetch, curl, ffmpeg http) cannot reach the network,
//  - for ffmpeg/ffprobe: `-protocol_whitelist file,pipe,fd` on every input,
//    so media can only be read from local files.
// A source-scan test fails if any other module imports node:child_process.

export const SECRET_ENV =
	/ELEVEN|XI_API|API_KEY|APIKEY|SECRET|TOKEN|PASSWORD|CREDENTIAL|AWS_|OPENAI|ANTHROPIC|GOOGLE_APPLICATION/i;

const BLACKHOLE = 'http://127.0.0.1:9';

export const safeEnv = (
	base: Record<string, string | undefined>,
): Record<string, string> => {
	const env: Record<string, string> = {};
	for (const [key, value] of Object.entries(base)) {
		if (value !== undefined && !SECRET_ENV.test(key)) {
			env[key] = value;
		}
	}

	for (const key of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY']) {
		env[key] = BLACKHOLE;
		env[key.toLowerCase()] = BLACKHOLE;
	}

	env.NO_PROXY = '';
	env.no_proxy = '';
	return env;
};

const LOCAL_ONLY = ['-protocol_whitelist', 'file,pipe,fd'];

const isFf = (bin: string, name: 'ffmpeg' | 'ffprobe') =>
	path
		.basename(bin)
		.toLowerCase()
		.replace(/\.exe$/, '') === name;

// Insert the whitelist before every `-i` (ffmpeg) or at the start (ffprobe).
export const localOnlyArgs = (bin: string, args: string[]): string[] => {
	if (isFf(bin, 'ffprobe')) {
		return [...LOCAL_ONLY, ...args];
	}

	if (!isFf(bin, 'ffmpeg')) {
		return args;
	}

	const out: string[] = [];
	for (let i = 0; i < args.length; i++) {
		// lavfi inputs are generated, not read through a protocol
		const lavfi = args[i - 2] === '-f' && args[i - 1] === 'lavfi';
		if (args[i] === '-i' && !lavfi) {
			out.push(...LOCAL_ONLY);
		}

		out.push(args[i]);
	}

	return out;
};

export const runTool = (
	bin: string,
	args: string[],
	{capture}: {capture: boolean},
): string => {
	try {
		const result = execFileSync(bin, localOnlyArgs(bin, args), {
			env: safeEnv(process.env),
			encoding: 'utf8',
			stdio: ['ignore', capture ? 'pipe' : 'ignore', 'pipe'],
			maxBuffer: 64 * 1024 * 1024,
		});
		return typeof result === 'string' ? result : '';
	} catch (err) {
		const e = err as {stderr?: string; status?: number | null; message: string};
		const detail =
			(e.stderr ?? '').trim().slice(-800) || e.message.slice(0, 300);
		throw new Error(
			`${path.basename(bin)} failed (exit ${e.status ?? '?'}): ${detail}`,
		);
	}
};

// Like runTool but returns stderr (ffmpeg prints measurements there).
export const runToolStderr = (bin: string, args: string[]): string => {
	const result = spawnSync(bin, localOnlyArgs(bin, args), {
		env: safeEnv(process.env),
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'pipe'],
		maxBuffer: 64 * 1024 * 1024,
	});
	if (result.error) {
		throw result.error;
	}

	if (result.status !== 0) {
		throw new Error(
			`${path.basename(bin)} exited with ${result.status}: ${String(result.stderr).slice(-800)}`,
		);
	}

	return String(result.stderr);
};
