// Subtitle QA for a story cut or a published narration.json. Run with Bun so a
// TypeScript story module can be imported directly:
//   bun .agents/skills/create-night-story-video/scripts/check-captions.mjs packages/example/src/<Series>/story.ts
// Errors are timing defects or violations of the editorial line limits.
// Text length is only a proxy; browser renders must verify width and wrapping.
// Narrated subtitles mirror speech, so 20 cps flags outliers; pass
// --max-cps 17 for the strict reading-speed reference used for dialogue.
import {readFileSync, writeFileSync} from 'node:fs';
import {isAbsolute, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const {values, positionals} = parseArgs({
	allowPositionals: true,
	options: {
		help: {type: 'boolean'},
		export: {type: 'string'},
		fps: {type: 'string'},
		'max-line': {type: 'string', default: '55'},
		'hard-line': {type: 'string', default: '70'},
		'max-cps': {type: 'string', default: '20'},
		'min-ms': {type: 'string', default: '833'},
		show: {type: 'string', default: '12'},
		json: {type: 'string'},
	},
});
if (values.help || positionals.length !== 1) {
	console.log(
		'Usage: bun check-captions.mjs <story.ts | narration.json> [--export name] [--fps 24] [--max-line 55] [--hard-line 70] [--max-cps 20] [--min-ms 833] [--show 12] [--json out.json]',
	);
	process.exit(values.help ? 0 : 2);
}
const [file] = positionals;
const path = isAbsolute(file) ? file : resolve(process.cwd(), file);
const limits = {
	maxLine: Number(values['max-line']),
	hardLine: Number(values['hard-line']),
	maxCps: Number(values['max-cps']),
	minMs: Number(values['min-ms']),
};
const show = Number(values.show);
if (
	Object.values(limits).some((n) => !Number.isFinite(n) || n <= 0) ||
	limits.maxLine > limits.hardLine ||
	!Number.isSafeInteger(show) ||
	show < 0
) {
	throw new Error(
		'Ngưỡng phải là số dương, max-line ≤ hard-line, show là số nguyên ≥ 0.',
	);
}

// Normalize both inputs to [{id, frames, captions}] with scene-local times.
let fps;
let scenes;
if (path.endsWith('.json')) {
	const data = JSON.parse(readFileSync(path, 'utf8'));
	if (values.export || !Array.isArray(data?.scenes) || data.scenes.length === 0)
		throw new Error(
			'Cần narration.json có scenes; --export chỉ dùng với module kịch bản.',
		);
	fps = data.fps;
	scenes = data.scenes.map((scene, i) => ({
		id: scene?.id ?? `scene-${i + 1}`,
		frames: scene?.durationFrames,
		captions: scene?.captions,
	}));
} else {
	// Import evaluates the module; use only a trusted, data-only story module.
	const module = await import(pathToFileURL(path).href);
	const isCut = (value) =>
		value &&
		typeof value === 'object' &&
		!Array.isArray(value) &&
		Object.values(value).length > 0 &&
		Object.values(value).every(
			(beat) =>
				typeof beat?.frames === 'number' && Array.isArray(beat?.captions),
		);
	const cuts = Object.keys(module).filter((key) => isCut(module[key]));
	const name = values.export ?? (cuts.length === 1 ? cuts[0] : null);
	if (!isCut(module[name]))
		throw new Error(
			'Không xác định được export dạng {id: {frames, captions}}; dùng --export <tên>.',
		);
	fps = module.fps ?? 24;
	scenes = Object.entries(module[name]).map(([id, beat]) => ({
		id,
		frames: beat.frames,
		captions: beat.captions,
	}));
}
fps = values.fps === undefined ? fps : Number(values.fps);
if (!Number.isFinite(fps) || fps <= 0) throw new Error('fps phải là số dương.');

const errors = [];
const warnings = [];
const cpsValues = [];
let captionCount = 0;
let longest = 0;
for (const scene of scenes) {
	if (
		!Number.isSafeInteger(scene.frames) ||
		scene.frames <= 0 ||
		!Array.isArray(scene.captions)
	) {
		errors.push(`${scene.id}: thiếu thời lượng cảnh hợp lệ hoặc mảng captions`);
		continue;
	}
	let previousEnd = 0;
	scene.captions.forEach((caption, index) => {
		const where = `${scene.id}#${index + 1}`;
		captionCount++;
		if (typeof caption?.text !== 'string' || !caption.text.trim()) {
			errors.push(
				`${where}: phụ đề thiếu chữ; dùng captions: [] cho cảnh không phụ đề`,
			);
			return;
		}
		const {startMs, endMs} = caption;
		if (
			!Number.isFinite(startMs) ||
			!Number.isFinite(endMs) ||
			startMs < 0 ||
			endMs <= startMs
		) {
			errors.push(`${where}: mốc thời gian không hợp lệ`);
			return;
		}
		const lines = caption.text.normalize('NFC').split(/\r\n|\n|\r/);
		const spoken = lines.join(' ');
		const ms = endMs - startMs;
		const cps = [...spoken].length / (ms / 1000);
		cpsValues.push(cps);
		for (const line of lines) longest = Math.max(longest, [...line].length);
		if (lines.length > 2)
			errors.push(`${where}: ${lines.length} dòng (tối đa 2)`);
		for (const line of lines) {
			const length = [...line].length;
			if (length > limits.hardLine)
				errors.push(
					`${where}: dòng ${length} ký tự vượt giới hạn ${limits.hardLine}: “${line}”`,
				);
			else if (length > limits.maxLine)
				warnings.push(
					`${where}: dòng ${length} ký tự (> ${limits.maxLine}): “${line}”`,
				);
		}
		if (startMs < previousEnd) errors.push(`${where}: chồng lên câu trước`);
		const sceneMs = (scene.frames * 1000) / fps;
		if (endMs > sceneMs + 1e-6)
			errors.push(
				`${where}: kết thúc sau cảnh (${endMs.toFixed(2)} > ${sceneMs.toFixed(2)} ms)`,
			);
		const first = Math.ceil((startMs * fps) / 1000 - 1e-8);
		const end = Math.min(scene.frames, Math.ceil((endMs * fps) / 1000 - 1e-8));
		if (first >= end)
			errors.push(`${where}: không có frame nào hiển thị ở ${fps} fps`);
		if (ms < limits.minMs)
			warnings.push(`${where}: hiện ${Math.round(ms)} ms (< ${limits.minMs})`);
		if (cps > limits.maxCps)
			warnings.push(
				`${where}: ${cps.toFixed(1)} ký tự/giây (> ${limits.maxCps})`,
			);
		previousEnd = Math.max(previousEnd, endMs);
	});
}

const sorted = [...cpsValues].sort((a, b) => a - b);
const p95 = sorted.length ? sorted[Math.ceil(sorted.length * 0.95) - 1] : 0;
const summary = {
	file,
	fps,
	scenes: scenes.length,
	captions: captionCount,
	errors: errors.length,
	warnings: warnings.length,
	longestLine: longest,
	cpsP95: Number(p95.toFixed(1)),
	limits,
};
console.log(
	`${file}: ${summary.scenes} cảnh, ${summary.captions} câu · lỗi ${summary.errors} · cảnh báo ${summary.warnings} · dòng dài nhất ${longest} ký tự · p95 ${summary.cpsP95} ký tự/giây`,
);
for (const item of errors) console.log(`  ✗ ${item}`);
for (const item of warnings.slice(0, show)) console.log(`  ⚠ ${item}`);
if (warnings.length > show)
	console.log(`  … thêm ${warnings.length - show} cảnh báo (--show N)`);
const jsonFile = values.json;
if (jsonFile)
	writeFileSync(
		resolve(jsonFile),
		`${JSON.stringify({...summary, errorList: errors, warningList: warnings}, null, 2)}\n`,
	);
process.exitCode = errors.length ? 1 : 0;
