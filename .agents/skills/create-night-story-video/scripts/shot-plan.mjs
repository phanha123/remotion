// Read the shot list declared in story.ts (beats with `shots: [{lens,
// picture | direction, first, last}]`) and measure the PLAN before anything
// is drawn: how long the film stays in one set, which camera setups repeat,
// which shots hold too long, and whether shot sizes and angles vary. Pixel
// metrics (shot-variety.py) cannot tell "same staging, actors moved" from a
// new setup; the plan can. Run with Bun so the TypeScript module loads:
//   bun .agents/skills/create-night-story-video/scripts/shot-plan.mjs packages/example/src/<Series>/story.ts
// `lens` is "<set>.<name>"; a lens without a dot is its own set.
import {readFileSync, writeFileSync} from 'node:fs';
import {isAbsolute, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const {values, positionals} = parseArgs({
	allowPositionals: true,
	options: {
		help: {type: 'boolean'},
		export: {type: 'string'},
		'max-set': {type: 'string', default: '90'},
		'max-shot': {type: 'string', default: '14'},
		'max-reuse': {type: 'string', default: '3'},
		'min-sizes': {type: 'string', default: '3'},
		narration: {type: 'string'},
		frames: {type: 'boolean'},
		json: {type: 'string'},
	},
});
if (values.help || positionals.length !== 1) {
	console.log(
		'Usage: bun shot-plan.mjs <story.ts> [--narration narration.json] [--frames] [--export name] [--max-set 90] [--max-shot 14] [--max-reuse 3] [--min-sizes 3] [--json out.json]\n  --narration: time shots on the voiced cut (same scene ids and cue order).\n  --frames: print only the mid frame of every shot, comma separated, for render-keyframes --frames; then label the sheet with plan-sheet.py.',
	);
	process.exit(values.help ? 0 : 2);
}
const limits = {
	maxSet: Number(values['max-set']),
	maxShot: Number(values['max-shot']),
	maxReuse: Number(values['max-reuse']),
	minSizes: Number(values['min-sizes']),
};
const file = positionals[0];
// Import evaluates the module; use only a trusted, data-only story module.
const module = await import(
	pathToFileURL(isAbsolute(file) ? file : resolve(process.cwd(), file)).href
);
const isCut = (value) =>
	value &&
	typeof value === 'object' &&
	!Array.isArray(value) &&
	Object.values(value).length > 0 &&
	Object.values(value).every(
		(beat) => typeof beat?.frames === 'number' && Array.isArray(beat?.captions),
	);
const cuts = Object.keys(module).filter((key) => isCut(module[key]));
const name = values.export ?? (cuts.length === 1 ? cuts[0] : null);
if (!isCut(module[name]))
	throw new Error(
		'Không thấy export dạng {id: {frames, captions}}; dùng --export <tên>.',
	);
const fps = module.fps ?? 24;

// Vocabulary a storyboard uses for shot size and camera angle. Order matters:
// the first match wins, so "rất cận" is read before "cận".
const sizes = [
	['đặc tả', /đặc tả|rất cận|cận chi tiết|extreme close|insert/i],
	['cận', /\bcận\b|close/i],
	['trung', /\btrung\b|medium|hai người|two-shot/i],
	['toàn', /\btoàn\b|wide|xác lập|establish/i],
];
const angles = [
	['qua vai', /qua vai|over the shoulder|ots/i],
	['ngược', /ngược|reverse|đối diện/i],
	['thấp', /\bthấp\b|low angle|từ dưới/i],
	['cao', /\bcao\b|từ trên|high angle|nhìn xuống|bird/i],
	['chủ quan', /góc nhìn|pov|qua mắt/i],
	['qua khung', /qua cửa|qua khe|qua cán|tiền cảnh|foreground|qua lá/i],
];
const classify = (text, table) =>
	table.find(([, regex]) => regex.test(text))?.[0] ?? null;

// On the voiced cut the same cue indexes start at different times; the
// shot list stays the plan, the narration supplies the clock.
let voiced = null;
if (values.narration) {
	const data = JSON.parse(readFileSync(resolve(values.narration), 'utf8'));
	voiced = new Map(data.scenes.map((scene) => [scene.id, scene]));
}
const shots = [];
let from = 0;
for (const [id, draft] of Object.entries(module[name])) {
	const cut = voiced?.get(id);
	if (voiced && !cut) throw new Error(`narration.json thiếu cảnh ${id}.`);
	const beat = cut
		? {...draft, frames: cut.durationFrames, captions: cut.captions}
		: draft;
	if (cut) from = cut.fromFrame;
	const list = Array.isArray(draft.shots) ? draft.shots : [];
	list.forEach((shot, i) => {
		const start = beat.captions[shot.first]?.startMs ?? 0;
		const next = list[i + 1];
		const end =
			next === undefined
				? (beat.frames * 1000) / fps
				: (beat.captions[next.first]?.startMs ?? (beat.frames * 1000) / fps);
		const text = String(shot.picture ?? shot.direction ?? '');
		const lens = String(shot.lens);
		shots.push({
			scene: id,
			lens,
			set: lens.includes('.') ? lens.split('.')[0] : lens,
			start: from / fps + start / 1000,
			seconds: (end - start) / 1000,
			size: classify(text, sizes),
			angle: classify(text, angles),
			text,
		});
	});
	from += beat.frames;
}
if (shots.length === 0)
	throw new Error(
		'Kịch bản chưa khai báo shots (lens + picture). Xem episode-blueprint.md.',
	);
for (const shot of shots)
	shot.frame = Math.round((shot.start + shot.seconds / 2) * fps);
if (values.frames) {
	console.log(shots.map((shot) => shot.frame).join(','));
	process.exit(0);
}

const total = from / fps;
const clock = (s) =>
	`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const errors = [];
const warnings = [];

// 1. Continuous time in one set (consecutive shots, across scene borders).
// A long scene in one place is fine when the staging keeps changing (a fight
// in an arena); it reads as a slideshow when sizes and angles stay the same.
const runs = [];
for (const shot of shots) {
	const last = runs.at(-1);
	if (last && last.set === shot.set) {
		last.seconds += shot.seconds;
		last.members.push(shot);
	} else
		runs.push({
			set: shot.set,
			start: shot.start,
			seconds: shot.seconds,
			members: [shot],
		});
}
for (const run of runs.filter((r) => r.seconds > limits.maxSet)) {
	const runSizes = new Set(run.members.map((s) => s.size).filter(Boolean)).size;
	const runAngles = new Set(run.members.map((s) => s.angle).filter(Boolean))
		.size;
	const where = `${clock(run.start)} ở bối cảnh “${run.set}” liền ${Math.round(run.seconds)} s (${run.members.length} góc, ${runSizes} cỡ cảnh, ${runAngles} kiểu góc đặc biệt)`;
	if (runSizes < 3 || runAngles < 2)
		errors.push(
			`${where}: dàn dựng đơn điệu; cần ≥ 3 cỡ cảnh và ≥ 2 kiểu góc (qua vai, ngược, thấp/cao, qua tiền cảnh) hoặc chen cảnh khác`,
		);
	else warnings.push(`${where}: dài nhưng đa dạng; xem lại nhịp trong Studio`);
}
for (const run of runs) run.shots = run.members.length;

// 2. One camera setup reused many times reads as a template.
const reuse = new Map();
for (const shot of shots) reuse.set(shot.lens, (reuse.get(shot.lens) ?? 0) + 1);
for (const [lens, count] of reuse)
	if (count > limits.maxReuse)
		warnings.push(
			`góc “${lens}” dùng ${count} lần (> ${limits.maxReuse}): đổi cỡ hoặc hướng ở lần lặp`,
		);

// 3. Long holds of one shot.
for (const shot of shots.filter((s) => s.seconds > limits.maxShot))
	warnings.push(
		`${clock(shot.start)} ${shot.scene} “${shot.lens}” giữ ${Math.round(shot.seconds)} s (> ${limits.maxShot} s): thêm thay đổi hình hoặc cắt`,
	);

// 4. Size and angle grammar: unspecified shots and monotony.
const unspecified = shots.filter((s) => s.size === null);
const sizeShare = Object.fromEntries(
	sizes.map(([label]) => [
		label,
		shots
			.filter((s) => s.size === label)
			.reduce((sum, s) => sum + s.seconds, 0) / total,
	]),
);
const angleShare = Object.fromEntries(
	angles.map(([label]) => [
		label,
		shots.filter((s) => s.angle === label).length,
	]),
);
const usedSizes = Object.values(sizeShare).filter((v) => v > 0).length;
if (usedSizes < limits.minSizes)
	errors.push(
		`chỉ dùng ${usedSizes} cỡ cảnh (< ${limits.minSizes}); xen toàn, trung, cận, đặc tả`,
	);
if (unspecified.length / shots.length > 0.25)
	warnings.push(
		`${unspecified.length}/${shots.length} góc không ghi cỡ cảnh trong mô tả hình; ghi “toàn/trung/cận/đặc tả” để kiểm được`,
	);
let flat = 0;
let longestFlat = 0;
for (const shot of shots) {
	flat = shot.angle === null ? flat + shot.seconds : 0;
	longestFlat = Math.max(longestFlat, flat);
}
if (longestFlat > 120)
	warnings.push(
		`${Math.round(longestFlat)} s liên tiếp chỉ có máy ngang tầm mắt; thêm góc thấp/cao, qua vai, ngược hoặc qua tiền cảnh`,
	);

const percent = (v) => `${Math.round(v * 100)}%`;
console.log(
	`${file}: ${shots.length} góc, ${reuse.size} góc riêng, ${runs.length} đoạn bối cảnh, ${(shots.length / (total / 60)).toFixed(1)} góc/phút · lỗi ${errors.length} · cần xem ${warnings.length}`,
);
console.log(
	`  cỡ cảnh theo thời lượng: ${sizes.map(([l]) => `${l} ${percent(sizeShare[l])}`).join(', ')}, không ghi ${percent(unspecified.reduce((s, x) => s + x.seconds, 0) / total)}`,
);
console.log(
	`  góc đặc biệt (số góc): ${angles.map(([l]) => `${l} ${angleShare[l]}`).join(', ')}; ngang tầm mắt liên tiếp dài nhất ${Math.round(longestFlat)} s`,
);
const longestRun = runs.reduce((a, b) => (b.seconds > a.seconds ? b : a));
console.log(
	`  ở một bối cảnh lâu nhất: “${longestRun.set}” ${Math.round(longestRun.seconds)} s từ ${clock(longestRun.start)}`,
);
for (const item of errors) console.log(`  ✗ ${item}`);
for (const item of warnings) console.log(`  ⚠ ${item}`);
if (values.json)
	writeFileSync(
		resolve(values.json),
		`${JSON.stringify({file, limits, total, shots, runs: runs.map(({members, ...run}) => run), errors, warnings, sizeShare, angleShare}, null, 2)}\n`,
	);
process.exitCode = errors.length ? 1 : 0;
