// Loudness of an exported film or audio mix, read-only, using the ffmpeg
// already installed (PATH or --ffmpeg). YouTube plays louder uploads quieter
// but does not raise quiet ones, so a mix far below -14 LUFS just sounds weak
// next to other videos; true peaks above -1 dBTP may clip after encoding.
//   node .agents/skills/create-night-story-video/scripts/check-loudness.mjs <file.mp4|wav> [--target=-14] [--tolerance=2] [--max-peak=-1] [--json out.json]
// Negative values need the "=" form.
import {spawnSync} from 'node:child_process';
import {existsSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseArgs} from 'node:util';

const {values, positionals} = parseArgs({
	allowPositionals: true,
	options: {
		help: {type: 'boolean'},
		ffmpeg: {type: 'string', default: 'ffmpeg'},
		target: {type: 'string', default: '-14'},
		tolerance: {type: 'string', default: '2'},
		'max-peak': {type: 'string', default: '-1'},
		'fix-out': {type: 'string'},
		json: {type: 'string'},
	},
});
if (values.help || positionals.length !== 1) {
	console.log(
		'Usage: node check-loudness.mjs <file> [--ffmpeg path] [--target=-14] [--tolerance=2] [--max-peak=-1] [--fix-out new-file] [--json out.json]\n  --fix-out writes a NEW file normalised with two-pass loudnorm (video stream copied); it never overwrites the input or an existing file.',
	);
	process.exit(values.help ? 0 : 2);
}
const target = Number(values.target);
const tolerance = Number(values.tolerance);
const maxPeak = Number(values['max-peak']);
const file = positionals[0];
const run = spawnSync(
	values.ffmpeg,
	[
		'-hide_banner',
		'-nostats',
		'-i',
		file,
		'-vn',
		'-af',
		'ebur128=peak=true',
		'-f',
		'null',
		'-',
	],
	{encoding: 'utf8', maxBuffer: 64 * 1024 * 1024},
);
if (run.error) {
	console.error(
		`Không chạy được ffmpeg (${run.error.code ?? run.error.message}). Truyền --ffmpeg <đường dẫn cục bộ>; công cụ không tự tải.`,
	);
	process.exit(2);
}
const log = run.stderr;
const summary = log.slice(log.lastIndexOf('Summary:'));
const number = (label) => {
	const m = new RegExp(`${label}:\\s*(-?[\\d.]+|-inf)`).exec(summary);
	return m ? (m[1] === '-inf' ? -Infinity : Number(m[1])) : null;
};
const integrated = number('I');
const range = number('LRA');
const peak = number('Peak');
if (integrated === null)
	throw new Error(
		`ffmpeg không trả phép đo loudness cho ${file} (không có âm thanh?).`,
	);
const errors = [];
if (Math.abs(integrated - target) > tolerance)
	errors.push(
		`độ ồn ${integrated} LUFS lệch mục tiêu ${target} ± ${tolerance}: ${integrated < target ? 'tăng gain toàn mix (giữ tỉ lệ lời/nhạc), rồi kiểm lại đỉnh' : 'giảm gain toàn mix'}`,
	);
if (peak !== null && peak > maxPeak)
	errors.push(
		`đỉnh thực ${peak} dBTP > ${maxPeak}: hạ gain hoặc thêm limiter mềm trước khi xuất`,
	);
const warnings = [];
if (range !== null && range < 3)
	warnings.push(
		`dải động ${range} LU rất hẹp: kiểm khoảng lặng và cao trào có còn khác nhau`,
	);
console.log(
	`${file}: ${integrated} LUFS, đỉnh ${peak} dBTP, LRA ${range} LU · ${errors.length ? 'chưa đạt' : 'đạt'}`,
);
for (const item of errors) console.log(`  ✗ ${item}`);
for (const item of warnings) console.log(`  ⚠ ${item}`);
// Repair into a new file: measure, then apply loudnorm with the measured
// values (linear when possible, so the mix balance and dynamics survive).
let fixed = null;
if (values['fix-out']) {
	const out = resolve(values['fix-out']);
	if (out === resolve(file))
		throw new Error('--fix-out phải là tệp mới, không ghi đè bản gốc.');
	if (existsSync(out))
		throw new Error(`${values['fix-out']} đã tồn tại; chọn tên mới.`);
	const tp = Math.min(maxPeak, -1.5);
	const filter = `loudnorm=I=${target}:TP=${tp}:LRA=11`;
	const pass1 = spawnSync(
		values.ffmpeg,
		[
			'-hide_banner',
			'-nostats',
			'-i',
			file,
			'-vn',
			'-af',
			`${filter}:print_format=json`,
			'-f',
			'null',
			'-',
		],
		{encoding: 'utf8', maxBuffer: 64 * 1024 * 1024},
	);
	const block = /\{[^{}]*"input_i"[^{}]*\}/.exec(pass1.stderr);
	if (!block) throw new Error('loudnorm không trả số đo; kiểm bản ffmpeg.');
	const measured = JSON.parse(block[0]);
	const second = `${filter}:measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:measured_LRA=${measured.input_lra}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true`;
	const video =
		/\.(mp4|mov|mkv|webm)$/i.test(file) && /\.(mp4|mov|mkv)$/i.test(out);
	const pass2 = spawnSync(
		values.ffmpeg,
		[
			'-hide_banner',
			'-loglevel',
			'error',
			'-n',
			'-i',
			file,
			...(video
				? [
						'-map',
						'0:v?',
						'-map',
						'0:a',
						'-c:v',
						'copy',
						'-c:a',
						'aac',
						'-b:a',
						'192k',
					]
				: []),
			'-af',
			second,
			'-ar',
			'48000',
			out,
		],
		{encoding: 'utf8'},
	);
	if (pass2.status !== 0)
		throw new Error(
			`ffmpeg không ghi được ${values['fix-out']}: ${pass2.stderr}`,
		);
	const check = spawnSync(
		process.execPath,
		[
			process.argv[1],
			out,
			`--target=${target}`,
			`--tolerance=${tolerance}`,
			`--max-peak=${maxPeak}`,
			'--ffmpeg',
			values.ffmpeg,
		],
		{encoding: 'utf8'},
	);
	fixed = {
		file: values['fix-out'],
		report: check.stdout.trim(),
		status: check.status,
	};
	console.log(`Đã ghi bản chuẩn hóa: ${fixed.report}`);
}
if (values.json)
	writeFileSync(
		resolve(values.json),
		`${JSON.stringify({file, integrated, peak, range, target, tolerance, maxPeak, errors, warnings, fixed}, null, 2)}\n`,
	);
process.exitCode = errors.length && (!fixed || fixed.status !== 0) ? 1 : 0;
