// Preloaded for every night-audio test run (bunfig.toml). Tests must be able
// to run on a machine with a real ElevenLabs key without ever using it.
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import {safeEnv, SECRET_ENV} from '../tools';

const refuse = (what: string) => () => {
	throw new Error(
		`Network access is disabled in night-audio tests (${what}). Inject a fake fetchImpl.`,
	);
};

// 1. Secrets: Bun auto-loads .env from the working directory before this
//    file runs, so scrub anything that looks like a key or token.
export const scrubbed: string[] = [];
for (const key of Object.keys(process.env)) {
	if (SECRET_ENV.test(key)) {
		scrubbed.push(key);
		delete process.env[key];
	}
}

// 2. Proxies to a closed port, for anything that honours them.
Object.assign(process.env, safeEnv({}));

// 3. Every in-process network API this runtime offers.
const g = globalThis as Record<string, unknown>;
g.fetch = refuse('fetch');
// Constructors must throw on `new`, not fail as "not a constructor".
const refuseClass = (what: string) =>
	class {
		constructor() {
			refuse(what)();
		}
	};
g.WebSocket = refuseClass('WebSocket');
g.EventSource = refuseClass('EventSource');
g.XMLHttpRequest = refuseClass('XMLHttpRequest');
const bun = Bun as unknown as Record<string, unknown>;
bun.connect = refuse('Bun.connect');
bun.udpSocket = refuse('Bun.udpSocket');
for (const [mod, names] of [
	[net, ['connect', 'createConnection']],
	[tls, ['connect']],
	[http, ['request', 'get']],
	[https, ['request', 'get']],
	[dns, ['lookup', 'resolve', 'resolve4', 'resolve6']],
] as const) {
	for (const name of names) {
		(mod as unknown as Record<string, unknown>)[name] = refuse(`${name}`);
	}
}

// 4. Bun subprocess APIs: force the safe environment. (node:child_process
//    imports cannot be patched from here; src/tools.ts is the only module
//    allowed to use it, which a source-scan test enforces.)
const {spawn} = Bun;
const {spawnSync} = Bun;
const withSafeEnv = <T extends {env?: Record<string, string | undefined>}>(
	options: T | undefined,
) => ({
	...(options ?? {}),
	env: safeEnv(options?.env ?? process.env),
});
bun.spawn = (
	cmd: unknown,
	options?: {env?: Record<string, string | undefined>},
) => (spawn as (c: unknown, o: unknown) => unknown)(cmd, withSafeEnv(options));
bun.spawnSync = (
	cmd: unknown,
	options?: {env?: Record<string, string | undefined>},
) =>
	(spawnSync as (c: unknown, o: unknown) => unknown)(cmd, withSafeEnv(options));

process.env.NIGHT_AUDIO_NO_NETWORK = '1';
