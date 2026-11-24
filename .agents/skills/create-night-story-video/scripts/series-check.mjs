// Compare the episodes of one series so a new chapter does not read like the
// last one with the names changed. YouTube reviews channels, not single
// videos: same title formula, same ending, same insert shot in every episode
// is the "inauthentic / repetitive" pattern. Read-only. Run with Bun so each
// story.ts can be imported:
//   bun .agents/skills/create-night-story-video/scripts/series-check.mjs --prefix TaySon [--new TaySonNewChapter] [--motif HandInsert,LensCrop]
// Episodes are folders in packages/example/src starting with --prefix that
// contain story.ts. With --new, only pairs involving that episode can fail;
// older pairs are reported as history.
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const {values} = parseArgs({
	options: {
		help: {type: 'boolean'},
		root: {type: 'string', default: 'packages/example/src'},
		prefix: {type: 'string'},
		new: {type: 'string'},
		motif: {type: 'string', default: 'HandInsert'},
		'max-motif': {type: 'string', default: '3'},
		'max-text': {type: 'string', default: '0.12'},
		'max-ending': {type: 'string', default: '0.25'},
		'max-lens': {type: 'string', default: '0.3'},
		json: {type: 'string'},
	},
});
if (values.help || !values.prefix) {
	console.log(
		'Usage: bun series-check.mjs --prefix <FolderPrefix> [--new <Folder>] [--root packages/example/src] [--motif A,B] [--max-motif 3] [--max-text 0.12] [--max-ending 0.25] [--max-lens 0.3] [--json out.json]',
	);
	process.exit(values.help ? 0 : 2);
}
const root = resolve(values.root);
const limits = {
	motif: Number(values['max-motif']),
	text: Number(values['max-text']),
	ending: Number(values['max-ending']),
	lens: Number(values['max-lens']),
};
const motifs = values.motif
	.split(',')
	.map((s) => s.trim())
	.filter(Boolean);

const isCut = (value) =>
	value &&
	typeof value === 'object' &&
	!Array.isArray(value) &&
	Object.values(value).length > 0 &&
	Object.values(value).every(
		(beat) => typeof beat?.frames === 'number' && Array.isArray(beat?.captions),
	);
const words = (text) =>
	text
		.normalize('NFC')
		.toLowerCase()
		.replace(/[|\n]/g, ' ')
		.replace(/[^\p{L}\p{N}\s]/gu, ' ')
		.split(/\s+/)
		.filter(Boolean);
const grams = (list, n) => {
	const out = new Set();
	for (let i = 0; i + n <= list.length; i++)
		out.add(list.slice(i, i + n).join(' '));
	return out;
};
const jaccard = (a, b) => {
	if (a.size === 0 || b.size === 0) return 0;
	let common = 0;
	for (const item of a) if (b.has(item)) common++;
	return common / (a.size + b.size - common);
};

const episodes = [];
for (const entry of readdirSync(root, {withFileTypes: true})) {
	if (!entry.isDirectory() || !entry.name.startsWith(values.prefix)) continue;
	const dir = join(root, entry.name);
	const storyFile = join(dir, 'story.ts');
	if (!existsSync(storyFile)) continue;
	// Import evaluates the module; use only trusted, data-only story modules.
	const module = await import(pathToFileURL(storyFile).href);
	const cutName = Object.keys(module).find((key) => isCut(module[key]));
	if (!cutName) continue;
	const beats = Object.values(module[cutName]);
	const lines = beats.flatMap((beat) =>
		beat.captions.map((c) => String(c.text)),
	);
	const spoken = beats.filter((beat) => beat.captions.length > 0);
	const ending = spoken
		.slice(-1)
		.flatMap((beat) => beat.captions.slice(-3).map((c) => String(c.text)));
	const lenses = new Set(
		beats.flatMap((beat) =>
			(beat.shots ?? []).map((shot) => String(shot.lens)),
		),
	);
	const code = readdirSync(dir)
		.filter((file) => file.endsWith('.tsx'))
		.map((file) => readFileSync(join(dir, file), 'utf8'))
		.join('\n');
	const motifCount = Object.fromEntries(
		motifs.map((name) => [
			name,
			(code.match(new RegExp(`<${name}\\b`, 'g')) ?? []).length,
		]),
	);
	episodes.push({
		folder: entry.name,
		title: String(module.title ?? ''),
		lines: lines.length,
		text: grams(words(lines.join(' ')), 3),
		ending: grams(words(ending.join(' ')), 2),
		lenses,
		sets: new Set([...lenses].map((lens) => lens.split('.')[0])),
		motifCount,
	});
}
if (episodes.length === 0)
	throw new Error(
		`Không thấy tập nào có story.ts với tiền tố ${values.prefix}.`,
	);
if (values.new && !episodes.some((e) => e.folder === values.new))
	throw new Error(`Không thấy tập ${values.new}.`);

const errors = [];
const warnings = [];
const counts = (e) =>
	values.new === undefined || e.folder === values.new ? errors : warnings;

// Titles: the same opening words or the same "A, B" two-part shape.
const lead = (title) => words(title).slice(0, 2).join(' ');
for (const e of episodes)
	for (const [name, count] of Object.entries(e.motifCount))
		if (count > limits.motif)
			counts(e).push(
				`${e.folder}: cảnh chèn ${name} ×${count} (> ${limits.motif}); đổi sang cận vật/mắt/chân khác`,
			);

const pairs = [];
for (let i = 0; i < episodes.length; i++)
	for (let j = i + 1; j < episodes.length; j++) {
		const a = episodes[i];
		const b = episodes[j];
		const sharedLenses = [...a.lenses].filter((lens) => b.lenses.has(lens));
		const pair = {
			a: a.folder,
			b: b.folder,
			text: jaccard(a.text, b.text),
			ending: jaccard(a.ending, b.ending),
			lens:
				sharedLenses.length /
				Math.max(1, Math.min(a.lenses.size, b.lenses.size)),
			title: lead(a.title) !== '' && lead(a.title) === lead(b.title),
			titleShape: /,/.test(a.title) && /,/.test(b.title),
		};
		pairs.push(pair);
		const sink =
			values.new === undefined ||
			a.folder === values.new ||
			b.folder === values.new
				? errors
				: warnings;
		const tag = `${a.folder} ↔ ${b.folder}`;
		if (pair.text > limits.text)
			sink.push(
				`${tag}: lời kể trùng ${Math.round(pair.text * 100)}% cụm 3 từ (> ${Math.round(limits.text * 100)}%)`,
			);
		if (pair.ending > limits.ending)
			sink.push(
				`${tag}: câu kết giống ${Math.round(pair.ending * 100)}% (> ${Math.round(limits.ending * 100)}%)`,
			);
		if (pair.lens > limits.lens)
			sink.push(
				`${tag}: ${sharedLenses.length} góc máy cùng tên (${Math.round(pair.lens * 100)}%): ${sharedLenses.slice(0, 5).join(', ')}`,
			);
		if (pair.title) sink.push(`${tag}: tên tập cùng mở đầu “${lead(a.title)}”`);
	}
const shapes = episodes.filter((e) => /,/.test(e.title)).length;
if (episodes.length >= 3 && shapes / episodes.length >= 0.75)
	warnings.push(
		`${shapes}/${episodes.length} tên tập cùng khuôn “vế 1, vế 2”; cân nhắc đổi cấu trúc tên`,
	);

console.log(
	`Series ${values.prefix}: ${episodes.length} tập · lỗi ${errors.length} · cần xem ${warnings.length}`,
);
for (const e of episodes)
	console.log(
		`  ${e.folder}: “${e.title}” · ${e.lines} câu · ${e.sets.size} bối cảnh · ${Object.entries(
			e.motifCount,
		)
			.map(([k, v]) => `${k}×${v}`)
			.join(' ')}`,
	);
for (const p of pairs)
	console.log(
		`  ${p.a} ↔ ${p.b}: lời ${Math.round(p.text * 100)}%, kết ${Math.round(p.ending * 100)}%, góc ${Math.round(p.lens * 100)}%`,
	);
for (const item of errors) console.log(`  ✗ ${item}`);
for (const item of warnings) console.log(`  ⚠ ${item}`);
if (values.json)
	writeFileSync(
		resolve(values.json),
		`${JSON.stringify({prefix: values.prefix, limits, episodes: episodes.map(({text, ending, lenses, sets, ...e}) => ({...e, lenses: [...lenses], sets: [...sets]})), pairs, errors, warnings}, null, 2)}\n`,
	);
process.exitCode = errors.length ? 1 : 0;
