// Read-only health check for this skill and the illustrated-story code it
// documents. Compare versions with --skill <dir> (its own finder is used).
import {spawnSync} from 'node:child_process';
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../../..');
const args = process.argv.slice(2);
if (args.includes('--help')) {
	console.log(
		'Usage: node .agents/skills/create-night-story-video/scripts/audit-skill.mjs [--skill <dir>] [--finder <file>] [--finder-flag <flag>]... [--queries <json>] [--films-root <dir>] [--json <out.json>] [--no-bench]',
	);
	process.exit(0);
}
const option = (name, fallback) => {
	const i = args.indexOf(name);
	return i === -1 ? fallback : args[i + 1];
};
const skill = resolve(repo, option('--skill', resolve(here, '..')));
const finder = resolve(
	repo,
	option('--finder', join(skill, 'scripts/find-components.mjs')),
);
const fixtures = JSON.parse(
	readFileSync(
		resolve(
			repo,
			option('--queries', join(here, 'fixtures/search-queries.json')),
		),
		'utf8',
	),
);
// Extra flags for every finder run, e.g. --finder-flag --no-catalog (ablation).
const finderFlags = args.flatMap((arg, i) =>
	arg === '--finder-flag' ? [args[i + 1]] : [],
);
const lib = join(repo, 'packages/example/src/lib/illustrated-story');
const show = (file) => relative(repo, file).split(sep).join('/');

const walk = (dir, keep) =>
	readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return walk(path, keep);
		return keep(path) ? [path] : [];
	});
const read = (file) => readFileSync(file, 'utf8');

// 1. Skill documents and frontmatter.
const docs = walk(skill, (file) => file.endsWith('.md'));
const skillMd = read(join(skill, 'SKILL.md'));
const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(skillMd)?.[1] ?? '';
const description = (/^description:\s*(.*)$/m.exec(front)?.[1] ?? '').trim();

// 2. Relative links must resolve, including #anchors to Markdown headings
// (GitHub slugs: lowercase, punctuation removed, spaces become hyphens).
const slug = (heading) =>
	heading
		.trim()
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\s_-]/gu, '')
		.replace(/\s/g, '-');
const anchorsOf = (file) =>
	new Set(
		[...read(file).matchAll(/^#{1,6}\s+(.+)$/gm)].map(([, heading]) =>
			slug(heading),
		),
	);
const links = {checked: 0, broken: []};
for (const file of docs) {
	for (const [, raw] of read(file).matchAll(/\]\(([^)\s]+)\)/g)) {
		if (/^(https?:|mailto:)/.test(raw)) continue;
		links.checked++;
		const [path, anchor] = decodeURI(raw).split('#');
		const target = path ? resolve(dirname(file), path) : file;
		if (!existsSync(target)) links.broken.push(`${show(file)} → ${raw}`);
		else if (anchor && target.endsWith('.md') && !anchorsOf(target).has(anchor))
			links.broken.push(`${show(file)} → ${raw} (không có tiêu đề này)`);
	}
}

// 3. Every symbol the catalog points to must still exist in that file.
const catalogFile = join(skill, 'references/component-catalog.md');
const catalog = read(catalogFile);
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const declares = (code, name) =>
	new RegExp(
		`\\b(?:const|let|var|function|class|type|interface|enum)\\s+${escapeRegex(name)}(?![\\w$])`,
	).test(code);
const exports = (code, name) =>
	new RegExp(
		`export\\s+(?:default\\s+)?(?:const|let|var|function|class|type|interface|enum)\\s+${escapeRegex(name)}(?![\\w$])`,
	).test(code) ||
	new RegExp(
		`export\\s*(?:type\\s*)?\\{[^}]*(?<![\\w$])${escapeRegex(name)}\\s*[,}]`,
	).test(code);
const symbols = [];

for (const [, label, path, names] of catalog.matchAll(
	/\[`([^`]+)`\]\(([^)]+\.[cm]?[jt]sx?)\)(?:\s*·\s*((?:`[\w$]+`(?:\s*,\s*)?)+))?/gi,
)) {
	const labels = names
		? [...names.matchAll(/`([\w$]+)`/g)].map(([, name]) => name)
		: /^[\w$]+$/.test(label)
			? [label]
			: [];
	if (!labels.length) continue;
	const file = resolve(dirname(catalogFile), path);
	const code = existsSync(file) ? read(file) : '';
	for (const name of labels) {
		symbols.push({
			file: show(file),
			name,
			status: exports(code, name)
				? 'export'
				: declares(code, name)
					? 'local'
					: 'missing',
		});
	}
}
const documentedExports = new Set(
	symbols.filter((item) => item.status === 'export').map((item) => item.name),
);
const libExports = walk(lib, (file) => /\.tsx?$/.test(file)).flatMap((file) =>
	[...read(file).matchAll(/export\s+(?:const|function|class)\s+(\w+)/g)].map(
		([, name]) => name,
	),
);

// 4. The shared library must not import from film folders.
const layering = walk(lib, (file) => /\.tsx?$/.test(file)).flatMap((file) =>
	[...read(file).matchAll(/from\s+['"](\.[^'"]+)['"]/g)]
		.filter(([, spec]) => !resolve(dirname(file), spec).startsWith(lib))
		.map(([, spec]) => `${show(file)} → ${spec}`),
);

// 5. Film compositions follow the 1024×576 @ 24 fps stage contract. Every
// folder that renders illustrated-story primitives is discovered, so a new
// episode cannot skip the check by not being listed in the fixtures.
const filmsRoot = resolve(repo, option('--films-root', 'packages/example/src'));
const filmDirs = readdirSync(filmsRoot, {withFileTypes: true})
	.filter((entry) => entry.isDirectory() && entry.name !== 'lib')
	.map((entry) => join(filmsRoot, entry.name))
	.filter((dir) =>
		readdirSync(dir).some(
			(file) =>
				/\.tsx?$/.test(file) &&
				/lib\/illustrated-story\//.test(read(join(dir, file))),
		),
	);
const discovered = filmDirs.flatMap((dir) =>
	readdirSync(dir)
		.filter(
			(file) =>
				/(^|-)entry\.tsx$/.test(file) &&
				/registerRoot\s*\(/.test(read(join(dir, file))),
		)
		.map((file) => show(join(dir, file))),
);
const entries = [...new Set([...fixtures.films, ...discovered])];
// Film folders must not import each other: a delivered episode silently
// becomes a library and an edit there changes every later episode.
const crossFilm = filmDirs.flatMap((dir) =>
	readdirSync(dir)
		.filter((file) => /\.tsx?$/.test(file))
		.flatMap((file) =>
			[...read(join(dir, file)).matchAll(/from\s+['"]\.\.\/([\w-]+)\//g)]
				.filter(
					([, folder]) =>
						folder !== 'lib' && filmDirs.includes(join(filmsRoot, folder)),
				)
				.map(([, folder]) => `${show(join(dir, file))} → ${folder}/`),
		),
);
const films = entries.flatMap((entry) => {
	if (!existsSync(join(repo, entry))) return [{entry, id: null, missing: true}];
	const code = read(join(repo, entry));
	return [...code.matchAll(/<Composition\b[\s\S]*?\/>/g)].map(([block]) => {
		const value = (key) =>
			new RegExp(`${key}=(?:\\{([^}]+)\\}|"([^"]+)")`)
				.exec(block)
				?.slice(1)
				.find(Boolean) ?? null;
		const width = value('width');
		const height = value('height');
		return {
			entry,
			id: value('id'),
			width,
			height,
			fps: value('fps'),
			stage: width === '1024' && height === '576',
		};
	});
});

// 6. find-components benchmark.
const bench = {};
if (!args.includes('--no-bench')) {
	for (const [set, queries] of Object.entries(fixtures.sets)) {
		const rows = queries.map(({query, expect, forbid}) => {
			const started = performance.now();
			const run = spawnSync(
				process.execPath,
				[finder, fixtures.directory, ...query, ...finderFlags],
				{cwd: repo, encoding: 'utf8', timeout: 30_000},
			);
			if (run.error || run.status !== 0) {
				throw new Error(
					`Không đo được truy vấn “${query.join(' ')}”: ${run.error?.message ?? (run.stderr?.trim() || `exit=${run.status}, signal=${run.signal}`)}`,
				);
			}
			const ms = Math.round(performance.now() - started);
			const results = run.stdout
				.split(/\r?\n/)
				.filter((line) => line.startsWith('['));
			const rank = expect
				? results.findIndex((line) => new RegExp(expect).test(line)) + 1
				: null;
			const forbidden = forbid
				? results.filter((line) => new RegExp(forbid).test(line)).length
				: 0;
			return {
				query: query.join(' '),
				rank,
				forbidden,
				results: results.length,
				ms,
			};
		});
		const scored = rows.filter((row) => row.rank !== null);
		bench[set] = {
			queries: rows.length,
			recallAt1: scored.filter((row) => row.rank === 1).length,
			recallAt5: scored.filter((row) => row.rank >= 1 && row.rank <= 5).length,
			found: scored.filter((row) => row.rank >= 1).length,
			empty: rows.filter((row) => row.results === 0).length,
			forbiddenHits: rows.reduce((sum, row) => sum + row.forbidden, 0),
			meanMs: Math.round(
				rows.reduce((sum, row) => sum + row.ms, 0) / rows.length,
			),
			rows,
		};
	}
}

const report = {
	skill: show(skill),
	finder: show(finder),
	finderFlags,
	skillMdLines: skillMd.split(/\r?\n/).length,
	descriptionChars: description.length,
	documents: docs.map(show),
	links,
	catalog: {
		symbols: symbols.length,
		exported: symbols.filter((s) => s.status === 'export').length,
		local: symbols
			.filter((s) => s.status === 'local')
			.map((s) => `${s.file}#${s.name}`),
		missing: symbols
			.filter((s) => s.status === 'missing')
			.map((s) => `${s.file}#${s.name}`),
		libExports: libExports.length,
		libUndocumented: libExports.filter((name) => !documentedExports.has(name)),
		knownReusable: fixtures.knownReusable.length,
		knownUndocumented: fixtures.knownReusable.filter(
			(name) => !documentedExports.has(name),
		),
	},
	layering,
	films,
	crossFilm,
	bench,
};

const pct = (part, whole) => `${part}/${whole}`;
console.log(
	`Skill: ${report.skill} (SKILL.md ${report.skillMdLines} dòng, description ${report.descriptionChars} ký tự)`,
);
console.log(`Liên kết: ${links.checked} đã kiểm, ${links.broken.length} hỏng`);
for (const item of links.broken) console.log(`  ✗ ${item}`);
console.log(
	`Danh mục: ${report.catalog.symbols} symbol (${report.catalog.exported} export, ${report.catalog.local.length} local, ${report.catalog.missing.length} mất)`,
);
for (const item of report.catalog.missing) console.log(`  ✗ mất: ${item}`);
console.log(
	`Độ phủ: lib ${pct(libExports.length - report.catalog.libUndocumented.length, libExports.length)}, tái dùng đã biết ${pct(report.catalog.knownReusable - report.catalog.knownUndocumented.length, report.catalog.knownReusable)}`,
);
if (report.catalog.knownUndocumented.length)
	console.log(`  chưa ghi: ${report.catalog.knownUndocumented.join(', ')}`);
console.log(`Phân lớp lib → thư mục phim: ${layering.length}`);
for (const item of layering) console.log(`  ⚠ ${item}`);
for (const film of films)
	console.log(
		film.missing
			? `  ✗ mất entry phim: ${film.entry}`
			: `${film.stage ? '' : '  ✗ '}Phim ${film.id} (${film.entry}): ${film.width}×${film.height} @ ${film.fps} ${film.stage ? '✓' : 'lệch khung 1024×576: chữ HTML 576p sẽ nhỏ và lệch ở bản giao'}`,
	);
const crossFolders = [
	...new Set(
		crossFilm.map((item) =>
			item.split(' → ')[0].split('/').slice(0, -1).join('/'),
		),
	),
];
console.log(
	`Import chéo giữa thư mục phim: ${crossFilm.length} dòng ở ${crossFolders.length} thư mục`,
);
for (const item of crossFilm.slice(0, 12)) console.log(`  ⚠ ${item}`);
if (crossFilm.length > 12)
	console.log(`  … thêm ${crossFilm.length - 12} (xem --json)`);
for (const [set, result] of Object.entries(bench)) {
	const recall = result.rows.some((row) => row.rank !== null)
		? `recall@1 ${pct(result.recallAt1, result.queries)}, recall@5 ${pct(result.recallAt5, result.queries)}, tìm thấy ${pct(result.found, result.queries)}, `
		: '';
	console.log(
		`Bench ${set}: ${recall}rỗng ${result.empty}, khớp cấm ${result.forbiddenHits}, ${result.meanMs} ms/truy vấn`,
	);
}
const jsonFile = option('--json', null);
if (jsonFile)
	writeFileSync(resolve(jsonFile), `${JSON.stringify(report, null, 2)}\n`);
process.exitCode =
	links.broken.length ||
	report.catalog.missing.length ||
	films.some((film) => film.missing || !film.stage)
		? 1
		: 0;
