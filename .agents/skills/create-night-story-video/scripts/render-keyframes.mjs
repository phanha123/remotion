// Visual QA for a film: bundle once, render chosen frames as PNG, record
// sha256 + render time, optionally check determinism (--repeat 2) and compare
// with an earlier run (--compare <dir>). Writes manifest.json and index.html.
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	statSync,
	writeFileSync,
} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname, isAbsolute, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../../..');
const example = join(repo, 'packages/example');
const usage = `Usage (from repo root):
  node .agents/skills/create-night-story-video/scripts/render-keyframes.mjs \\
    --entry packages/example/src/<Series>/entry.tsx --comp <CompositionId> \\
    --public-dir out/<slug>/public (--frames 0,240 | --seconds 2.5,10 | --auto 12)
    [--scale 1.875] [--repeat 2] [--compare <earlier-out-dir>] [--out <dir>]
    [--bundle <existing-dir>] [--props '<json>'] [--browser-executable <local-path>]`;

const {values} = parseArgs({
	options: {
		help: {type: 'boolean'},
		entry: {type: 'string'},
		comp: {type: 'string'},
		'public-dir': {type: 'string'},
		frames: {type: 'string'},
		seconds: {type: 'string'},
		auto: {type: 'string'},
		scale: {type: 'string', default: '1'},
		repeat: {type: 'string', default: '1'},
		compare: {type: 'string'},
		out: {type: 'string'},
		bundle: {type: 'string'},
		props: {type: 'string', default: '{}'},
		'browser-executable': {type: 'string'},
	},
});
const fromRepo = (path) => (isAbsolute(path) ? path : resolve(repo, path));
const show = (path) => relative(repo, path).split(sep).join('/');

if (values.help || !values.entry || !values.comp) {
	console.log(usage);
	process.exit(values.help ? 0 : 2);
}
const entry = fromRepo(values.entry);
const comp = values.comp;
const publicDir = values['public-dir'] ? fromRepo(values['public-dir']) : null;
const scale = Number(values.scale);
const repeat = Number(values.repeat);
const inputProps = JSON.parse(values.props);
if (
	!/^[A-Za-z0-9\u4e00-\u9fff-]+$/.test(comp) ||
	!Number.isFinite(scale) ||
	scale <= 0 ||
	scale > 16 ||
	!Number.isSafeInteger(repeat) ||
	repeat < 1 ||
	!inputProps ||
	typeof inputProps !== 'object' ||
	Array.isArray(inputProps)
) {
	throw new Error(
		'Cần composition ID hợp lệ, 0 < scale ≤ 16, repeat là số nguyên dương và props là object JSON.',
	);
}
if (
	[values.frames, values.seconds, values.auto].filter(
		(value) => value !== undefined,
	).length !== 1
) {
	throw new Error('Chọn đúng một trong --frames, --seconds và --auto.');
}
const auto = values.auto === undefined ? null : Number(values.auto);
if (auto !== null && (!Number.isSafeInteger(auto) || auto < 1))
	throw new Error('--auto phải là số nguyên dương.');
const sampleList = values.frames ?? values.seconds;
const samples =
	sampleList === undefined
		? null
		: sampleList.split(',').map((item) => (item.trim() ? Number(item) : NaN));
if (
	samples?.some(
		(n) =>
			!Number.isFinite(n) ||
			n < 0 ||
			(values.frames !== undefined && !Number.isSafeInteger(n)),
	)
) {
	throw new Error(
		'Mốc phải là số không âm; --frames nhận số nguyên, phân cách bằng dấu phẩy.',
	);
}
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const out = fromRepo(values.out ?? `out/keyframes/${comp}/${stamp}`);
const bundleDir = values.bundle ? fromRepo(values.bundle) : join(out, 'bundle');
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const propsHash = sha256(JSON.stringify(inputProps));
const timecode = (frame, fps) => {
	const seconds = Math.floor(frame / fps);
	const whole = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
	return Number.isInteger(fps)
		? `${whole}+${String(frame % fps).padStart(2, '0')}`
		: `${(frame / fps).toFixed(3)} s`;
};

if (!existsSync(entry) || !statSync(entry).isFile())
	throw new Error(`Không thấy entry ${show(entry)}.`);
if (publicDir && (!existsSync(publicDir) || !statSync(publicDir).isDirectory()))
	throw new Error(`Không thấy public dir ${show(publicDir)}.`);
if (
	existsSync(out) &&
	(!statSync(out).isDirectory() || readdirSync(out).length > 0)
)
	throw new Error(`Chọn --out khác: ${show(out)} đã có dữ liệu.`);
if (values.bundle && !existsSync(join(bundleDir, 'index.html')))
	throw new Error(`--bundle cần trỏ tới bundle có sẵn: ${show(bundleDir)}.`);
{
	const path = relative(publicDir ?? join(example, 'public'), out);
	if (!isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`))
		throw new Error('--out không được nằm trong --public-dir.');
}

const comparePath = values.compare ? fromRepo(values.compare) : null;
const compareFile =
	comparePath &&
	(comparePath.endsWith('.json')
		? comparePath
		: join(comparePath, 'manifest.json'));
const before = compareFile
	? JSON.parse(readFileSync(compareFile, 'utf8'))
	: null;
if (
	compareFile &&
	(!Array.isArray(before?.frames) ||
		before.comp !== comp ||
		before.entry !== show(entry) ||
		before.scale !== scale ||
		(before.propsHash ?? sha256('{}')) !== propsHash)
) {
	throw new Error(
		'--compare cần manifest cùng composition, entry, scale và props.',
	);
}

// Explicitly pass a local executable so the renderer cannot auto-download Chrome.
const chromePlatform = {
	win32: 'win64',
	darwin: process.arch === 'arm64' ? 'mac-arm64' : 'mac-x64',
	linux: process.arch === 'arm64' ? 'linux-arm64' : 'linux64',
}[process.platform];
const cachedChrome = chromePlatform
	? [example, repo]
			.map((root) =>
				join(
					root,
					'node_modules/.remotion/chrome-headless-shell',
					chromePlatform,
					`chrome-headless-shell-${chromePlatform}`,
					`chrome-headless-shell${process.platform === 'win32' ? '.exe' : ''}`,
				),
			)
			.find(existsSync)
	: null;
const executable = values['browser-executable']
	? fromRepo(values['browser-executable'])
	: cachedChrome;
if (!executable || !existsSync(executable) || !statSync(executable).isFile()) {
	throw new Error(
		'Không tìm thấy Chromium cục bộ; truyền --browser-executable <path>. Tool không tải browser.',
	);
}

// The CLI applies packages/example/remotion.config.ts (bundler override,
// rspack); the Node bundle() API would not.
let bundleMs = 0;
if (!values.bundle) {
	const started = performance.now();
	const cli = spawnSync(
		'bunx',
		[
			'--no-install',
			'remotion',
			'bundle',
			relative(example, entry),
			`--out-dir=${bundleDir}`,
			...(publicDir ? [`--public-dir=${publicDir}`] : []),
			'--disable-git-source',
			'--log=error',
		],
		{cwd: example, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']},
	);
	if (cli.status !== 0 || cli.error)
		throw new Error(
			`remotion bundle thất bại: ${cli.error?.message ?? (cli.stderr.trim() || cli.stdout.trim())}`,
		);
	bundleMs = Math.round(performance.now() - started);
}

// Chrome Headless Shell is cached under packages/example/node_modules/.remotion.
process.chdir(example);
const require = createRequire(join(example, 'package.json'));
const {
	openBrowser,
	selectComposition,
	renderStill,
} = require('@remotion/renderer');
const browser = await openBrowser('chrome', {
	logLevel: 'error',
	browserExecutable: executable,
});
const frames = [];
let composition;
let output;
let compare = null;
try {
	composition = await selectComposition({
		serveUrl: bundleDir,
		id: comp,
		inputProps,
		puppeteerInstance: browser,
		logLevel: 'error',
	});
	const {fps, durationInFrames: duration} = composition;
	const count = Math.min(auto ?? 0, duration);
	const wanted =
		samples?.map((n) =>
			values.seconds !== undefined ? Math.round(n * fps) : n,
		) ??
		Array.from({length: count}, (_, i) =>
			Math.floor(((i + 0.5) * duration) / count),
		);
	const chosen = [...new Set(wanted)].sort((a, b) => a - b);
	if (!chosen.length || chosen.at(-1) >= duration)
		throw new Error(
			`Mốc nằm ngoài composition; frame hợp lệ: 0 đến ${duration - 1}.`,
		);
	const previous = new Map(
		before?.frames.map((item) => [item.frame, item.sha256]),
	);
	if (before) {
		if (
			before.width !== composition.width ||
			before.height !== composition.height ||
			before.fps !== fps ||
			before.durationInFrames !== duration
		)
			throw new Error(
				'--compare cần cùng khung thiết kế, fps và thời lượng; xem ảnh cạnh nhau nếu thay đổi có chủ đích.',
			);
		if (
			chosen.some((frame) => !/^[0-9a-f]{64}$/.test(previous.get(frame) ?? ''))
		)
			throw new Error(
				'--compare thiếu hash hợp lệ cho ít nhất một frame đang chọn.',
			);
	}
	mkdirSync(out, {recursive: true});
	for (const frame of chosen) {
		const hashes = [];
		let ms = 0;
		for (let take = 0; take < repeat; take++) {
			const file = join(
				out,
				take === 0
					? `frame-${frame}.png`
					: `frame-${frame}.take${take + 1}.png`,
			);
			const started = performance.now();
			await renderStill({
				serveUrl: bundleDir,
				composition,
				inputProps,
				frame,
				output: file,
				imageFormat: 'png',
				scale,
				overwrite: false,
				puppeteerInstance: browser,
				logLevel: 'error',
			});
			if (take === 0) ms = Math.round(performance.now() - started);
			const png = readFileSync(file);
			output ??= [png.readUInt32BE(16), png.readUInt32BE(20)];
			hashes.push(sha256(png));
		}
		frames.push({
			frame,
			time: timecode(frame, fps),
			file: `frame-${frame}.png`,
			sha256: hashes[0],
			ms,
			deterministic:
				repeat > 1 ? hashes.every((hash) => hash === hashes[0]) : null,
		});
		console.log(
			`  ${timecode(frame, fps)}  khung ${frame}  ${ms} ms${repeat > 1 ? (frames.at(-1).deterministic ? '  ổn định' : '  ✗ KHÁC giữa các lần render') : ''}`,
		);
	}
	if (before) {
		compare = {
			against: show(compareFile),
			checked: frames.length,
			changed: frames
				.filter((item) => previous.get(item.frame) !== item.sha256)
				.map((item) => item.frame),
		};
	}
} finally {
	await browser.close({silent: true});
}

const manifest = {
	comp,
	entry: show(entry),
	publicDir: publicDir ? show(publicDir) : null,
	width: composition.width,
	height: composition.height,
	fps: composition.fps,
	durationInFrames: composition.durationInFrames,
	scale,
	propsHash,
	output,
	bundle: show(bundleDir),
	bundleMs,
	meanMsPerFrame: Math.round(
		frames.reduce((sum, item) => sum + item.ms, 0) / frames.length,
	),
	determinism:
		repeat > 1
			? {
					repeat,
					stable: frames.filter((item) => item.deterministic).length,
					of: frames.length,
				}
			: null,
	compare,
	frames,
};
writeFileSync(
	join(out, 'manifest.json'),
	`${JSON.stringify(manifest, null, 2)}\n`,
);
const changed = new Set(compare?.changed ?? []);
const escapeHtml = (text) =>
	text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
writeFileSync(
	join(out, 'index.html'),
	`<!doctype html><meta charset="utf-8"><title>${comp} · keyframes</title>
<style>body{margin:16px;background:#141210;color:#ede5ce;font:14px system-ui}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:14px}figure{margin:0}img{width:100%;display:block;border:1px solid #43311f}figcaption{padding:4px 0}.changed{color:#e5503b;font-weight:700}</style>
<h1>${comp} — ${manifest.output.join('×')} (scale ${scale})</h1>
<p>${frames.length} khung · ${manifest.meanMsPerFrame} ms/khung${manifest.determinism ? ` · ổn định ${manifest.determinism.stable}/${manifest.determinism.of}` : ''}${compare ? ` · so với ${escapeHtml(compare.against)}: đổi ${compare.changed.length}/${compare.checked}` : ''}</p>
<main>${frames
		.map(
			(item) =>
				`<figure><img src="${item.file}" alt="Khung ${item.frame}" loading="lazy"><figcaption>${item.time} · khung ${item.frame} · ${item.sha256.slice(0, 10)}${changed.has(item.frame) ? ' · <span class="changed">ĐÃ ĐỔI</span>' : ''}</figcaption></figure>`,
		)
		.join('')}</main>`,
);

console.log(
	`${comp}: ${frames.length} khung ${manifest.output.join('×')}, ${manifest.meanMsPerFrame} ms/khung${bundleMs ? `, bundle ${Math.round(bundleMs / 1000)} s` : ''}`,
);
if (manifest.determinism)
	console.log(
		`Tất định: ${manifest.determinism.stable}/${manifest.determinism.of} khung giống nhau giữa ${repeat} lần render`,
	);
if (compare)
	console.log(
		`So sánh: ${compare.changed.length}/${compare.checked} khung đổi${compare.changed.length ? `: ${compare.changed.join(', ')}` : ''}`,
	);
console.log(`Xem: ${show(join(out, 'index.html'))}`);
process.exitCode =
	(manifest.determinism &&
		manifest.determinism.stable < manifest.determinism.of) ||
	compare?.changed.length
		? 1
		: 0;
