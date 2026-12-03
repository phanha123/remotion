// `bun run test` entry: runs the suite with no .env loading, no secrets in
// the environment and proxies pointed at a closed port. The preload
// (src/test/no-network.ts, via bunfig.toml) adds in-process blocking.
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {safeEnv} from '../src/tools';

const root = path.resolve(import.meta.dir, '..');
const result = spawnSync(
	process.execPath,
	['--no-env-file', 'test', 'src', ...process.argv.slice(2)],
	{cwd: root, env: {...safeEnv(process.env), NIGHT_AUDIO_SAFE_RUNNER: '1'}, stdio: 'inherit'},
);
process.exit(result.status ?? 1);
