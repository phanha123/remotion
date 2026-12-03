import {describe, expect, test} from 'bun:test';
import dns from 'node:dns';
import {readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';
import tls from 'node:tls';
import {localOnlyArgs, runTool, safeEnv, SECRET_ENV} from '../tools';
import {hasFfmpeg, tempDir} from './helpers';

const SRC = path.resolve(import.meta.dir, '..');

const sourceFiles = (dir: string): string[] =>
	readdirSync(dir).flatMap((f) => {
		const full = path.join(dir, f);
		return statSync(full).isDirectory()
			? sourceFiles(full)
			: f.endsWith('.ts')
				? [full]
				: [];
	});

describe('test environment has no key and no network', () => {
	test('no secret-looking variable survives in process.env', () => {
		expect(Object.keys(process.env).filter((k) => SECRET_ENV.test(k))).toEqual(
			[],
		);
		expect(process.env.ELEVENLABS_API_KEY).toBeUndefined();
		expect(process.env.NIGHT_AUDIO_NO_NETWORK).toBe('1');
	});

	test('every in-process network API refuses', () => {
		const attempts: [string, () => unknown][] = [
			['fetch', () => fetch('https://api.elevenlabs.io/v1/models')],
			['WebSocket', () => new WebSocket('wss://api.elevenlabs.io')],
			[
				'Bun.connect',
				() =>
					Bun.connect({
						hostname: 'api.elevenlabs.io',
						port: 443,
						socket: {data() {}},
					}),
			],
			['net.connect', () => net.connect(443, 'api.elevenlabs.io')],
			['tls.connect', () => tls.connect(443, 'api.elevenlabs.io')],
			['http.request', () => http.request('http://api.elevenlabs.io')],
			['https.get', () => https.get('https://api.elevenlabs.io')],
			['dns.lookup', () => dns.lookup('api.elevenlabs.io', () => undefined)],
		];
		for (const [name, attempt] of attempts) {
			expect(attempt, name).toThrow(/Network access is disabled/);
		}
	});

	test('safeEnv removes secrets and blackholes proxies', () => {
		const env = safeEnv({
			ELEVENLABS_API_KEY: 'sk_x',
			XI_API_KEY: 'y',
			GITHUB_TOKEN: 'z',
			PATH: '/bin',
		});
		expect(env.ELEVENLABS_API_KEY).toBeUndefined();
		expect(env.XI_API_KEY).toBeUndefined();
		expect(env.GITHUB_TOKEN).toBeUndefined();
		expect(env.PATH).toBe('/bin');
		expect(env.HTTPS_PROXY).toBe('http://127.0.0.1:9');
	});

	test('ffmpeg/ffprobe inputs are restricted to local files', () => {
		expect(
			localOnlyArgs('ffmpeg', [
				'-i',
				'a.mp3',
				'-f',
				'lavfi',
				'-i',
				'sine',
				'o.mp3',
			]),
		).toEqual([
			'-protocol_whitelist',
			'file,pipe,fd',
			'-i',
			'a.mp3',
			'-f',
			'lavfi',
			'-i',
			'sine',
			'o.mp3',
		]);
		expect(localOnlyArgs('C:/x/ffprobe.exe', ['f.mp3'])[0]).toBe(
			'-protocol_whitelist',
		);
		expect(localOnlyArgs('bun', ['-v'])).toEqual(['-v']);
	});
});

describe('subprocesses get no key and no network', () => {
	test('a child bun process sees no key and cannot fetch', () => {
		const dir = tempDir();
		const script = path.join(dir, 'probe.ts');
		writeFileSync(
			script,
			[
				"const key = process.env.ELEVENLABS_API_KEY ?? 'none';",
				'let net = "blocked";',
				"try { await fetch('https://api.elevenlabs.io/v1/models', {signal: AbortSignal.timeout(5000)}); net = 'reached'; } catch { net = 'blocked'; }",
				'console.log(JSON.stringify({key, net}));',
			].join('\n'),
		);
		// Even if the parent had a key, the child must not inherit it.
		process.env.ELEVENLABS_API_KEY = 'sk_parent_should_not_leak_123456';
		try {
			const out = runTool('bun', ['--no-env-file', script], {capture: true});
			expect(JSON.parse(out.trim().split('\n').at(-1) as string)).toEqual({
				key: 'none',
				net: 'blocked',
			});
		} finally {
			delete process.env.ELEVENLABS_API_KEY;
		}
	}, 20_000);

	test.skipIf(!hasFfmpeg)('ffmpeg refuses network inputs', () => {
		expect(() =>
			runTool(
				'ffmpeg',
				[
					'-hide_banner',
					'-i',
					'https://api.elevenlabs.io/x.mp3',
					'-f',
					'null',
					'-',
				],
				{
					capture: false,
				},
			),
		).toThrow();
	});

	test('Bun.spawnSync is forced onto the safe environment', () => {
		process.env.ELEVENLABS_API_KEY = 'sk_parent_should_not_leak_654321';
		try {
			const proc = Bun.spawnSync([
				'bun',
				'--no-env-file',
				'-e',
				"console.log(process.env.ELEVENLABS_API_KEY ?? 'none')",
			]);
			expect(proc.stdout.toString().trim()).toBe('none');
		} finally {
			delete process.env.ELEVENLABS_API_KEY;
		}
	}, 20_000);
});

describe('auto-loaded .env (e.g. tests started from the repo root)', () => {
	test('a key Bun auto-loads from .env is scrubbed by the preload', () => {
		// Fake key only: simulates running `bun test` next to a real .env.
		const dir = tempDir();
		writeFileSync(
			path.join(dir, '.env'),
			['ELEVENLABS_API_KEY=sk_fake_autoloaded_0123456789', ''].join('\n'),
		);
		const preload = path.join(import.meta.dir, 'no-network.ts');
		const proc = Bun.spawnSync(
			[
				'bun',
				'--preload',
				preload,
				'-e',
				"console.log(process.env.ELEVENLABS_API_KEY ?? 'none')",
			],
			{cwd: dir},
		);
		expect(proc.stdout.toString().trim()).toBe('none');
	}, 20_000);
});

describe('source scan', () => {
	const files = sourceFiles(SRC).filter(
		(f) => !f.includes(`${path.sep}test${path.sep}`),
	);

	test('only tools.ts starts subprocesses; no module opens sockets', () => {
		const offenders = files.flatMap((file) => {
			const text = readFileSync(file, 'utf8');
			const bad: string[] = [];
			if (/from 'node:(net|tls|http|https|http2|dgram|dns)'/.test(text)) {
				bad.push('network module');
			}

			if (
				/from 'node:child_process'/.test(text) &&
				!file.endsWith('tools.ts')
			) {
				bad.push('child_process');
			}

			if (/Bun\.(spawn|connect)/.test(text)) {
				bad.push('Bun.spawn/connect');
			}

			return bad.map((b) => `${path.basename(file)}: ${b}`);
		});
		expect(offenders).toEqual([]);
	});

	test('fetch is only called by the injectable client', () => {
		const callers = files
			.filter((f) => /\bfetch\(/.test(readFileSync(f, 'utf8')))
			.map((f) => path.basename(f));
		expect(callers).toEqual(['client.ts']);
	});

	test('no key-shaped literal anywhere in the package source or data', () => {
		const data = path.resolve(SRC, '../data');
		const all = [...files, ...readdirSync(data).map((f) => path.join(data, f))];
		const leaks = all.filter((f) =>
			/sk_[A-Za-z0-9]{20,}/.test(readFileSync(f, 'utf8')),
		);
		expect(leaks).toEqual([]);
	});
});
