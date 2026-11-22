import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from 'node:fs';
import {join, resolve} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const scripts = fileURLToPath(new URL('../', import.meta.url));
const repo = resolve(scripts, '../../../..');
const cli = (script, ...args) => {
	const result = spawnSync(
		process.execPath,
		[join(scripts, `${script}.mjs`), ...args],
		{
			cwd: repo,
			encoding: 'utf8',
			timeout: 30_000,
		},
	);
	assert.ifError(result.error);
	assert.equal(result.signal, null);
	return result;
};

const scratch = (t) => {
	const out = join(repo, 'out');
	mkdirSync(out, {recursive: true});
	const dir = mkdtempSync(join(out, 'night-story-cli-'));
	t.after(() => rmSync(dir, {recursive: true, force: true}));
	return dir;
};

test('finder trả ứng viên theo khả năng, cùng props và nơi dùng thật', () => {
	const result = cli(
		'find-components',
		'packages/example/src',
		'tối mép',
		'--props',
		'--limit',
		'1',
	);
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /\[export lib [^\]]+\].*#InkStage/);
	assert.match(result.stdout, /vignette: number/);
	const subtitle = cli(
		'find-components',
		'packages/example/src',
		'StorySubtitle',
		'--usages',
		'--limit',
		'1',
	);
	assert.equal(subtitle.status, 0, subtitle.stderr);
	assert.match(subtitle.stdout, /#StorySubtitle\b/);
	assert.match(subtitle.stdout, /dùng ở: .*StoryCaptionTrack\.tsx/);
	const rain = cli('find-components', 'packages/example/src', 'rain');
	assert.equal(rain.status, 0, rain.stderr);
	assert.match(rain.stdout, /\[local.*\].*#Landscape/);
	assert.doesNotMatch(rain.stdout, /#Grain\b/);
	const lamp = cli(
		'find-components',
		'packages/example/src',
		'đèn dầu',
		'--props',
		'--limit',
		'1',
	);
	assert.equal(lamp.status, 0, lamp.stderr);
	assert.match(lamp.stdout, /^\[export lib [^\]]+\].*#LanternGlow\b/);
	assert.match(lamp.stdout, /variant: 'torch' \| 'oil'/);
});

test('finder nhận re-export và chỉ hiện tệp test khi được yêu cầu', (t) => {
	const dir = scratch(t);
	writeFileSync(
		join(dir, 'index.ts'),
		"export {DarkPlate as Background} from './DarkPlate';\nexport * from './DarkPlate';\n",
	);
	mkdirSync(join(dir, '__tests__'));
	writeFileSync(
		join(dir, '__tests__', 'Fixture.tsx'),
		'export const DarkPlate = () => null;\n',
	);
	const list = cli('find-components', dir, 'DarkPlate');
	assert.equal(list.status, 0, list.stderr);
	assert.match(list.stdout, /\[re-export.*#Background.*DarkPlate/);
	assert.match(list.stdout, /\[re-export.*#\*.*DarkPlate/);
	assert.doesNotMatch(list.stdout, /__tests__\/Fixture/);
	const expanded = cli('find-components', dir, 'DarkPlate', '--include-tests');
	assert.equal(expanded.status, 0, expanded.stderr);
	assert.match(expanded.stdout, /__tests__\/Fixture.tsx:1 #DarkPlate/);
});

test('caption QA chấp nhận mốc kề nhau, từ chối cue lọt giữa hai frame', (t) => {
	const dir = scratch(t);
	const path = join(dir, 'narration.json');
	const report = join(dir, 'report.json');
	const scene = {
		id: 'reveal',
		durationFrames: 48,
		captions: [
			{text: 'Đèn tắt.', startMs: 0, endMs: 1000},
			{text: 'Rồi lại sáng.', startMs: 1000, endMs: 2000},
		],
	};
	const check = () => {
		writeFileSync(path, JSON.stringify({fps: 24, scenes: [scene]}));
		return cli('check-captions', '--show', '0', path, '--json', report);
	};
	const valid = check();
	assert.equal(valid.status, 0, valid.stderr);
	assert.equal(JSON.parse(readFileSync(report, 'utf8')).captions, 2);
	scene.captions.splice(1, 0, {
		text: 'Khe quá ngắn.',
		startMs: 1001,
		endMs: 1002,
	});
	const invalid = check();
	assert.equal(invalid.status, 1, invalid.stderr);
	assert.match(invalid.stdout, /reveal#2: không có frame nào/);
	assert.match(invalid.stdout, /reveal#3: chồng lên câu trước/);
});

test('render CLI không ghi đè ảnh hoặc nhận mốc lỗi', (t) => {
	const dir = scratch(t);
	const sentinel = join(dir, 'manifest.json');
	writeFileSync(sentinel, 'not touched');
	const common = [
		'--entry',
		'packages/example/src/DuMotDotXuong/entry.tsx',
		'--comp',
		'DuMotDotXuong',
		'--out',
		dir,
	];
	const existing = cli('render-keyframes', ...common, '--frames', '0');
	assert.notEqual(existing.status, 0);
	assert.match(existing.stderr, /đã có dữ liệu/);
	const invalid = cli('render-keyframes', ...common, '--frames', '0,typo');
	assert.notEqual(invalid.status, 0);
	assert.match(invalid.stderr, /Mốc phải là số/);
	assert.equal(readFileSync(sentinel, 'utf8'), 'not touched');
});

test('release preflight bắt hồ sơ thiếu, mâu thuẫn đối tượng và mốc rủi ro', (t) => {
	const dir = scratch(t);
	const readme = join(dir, 'README.md');
	const story = join(dir, 'narration.json');
	const report = join(dir, 'report.json');
	writeFileSync(
		story,
		JSON.stringify({
			fps: 24,
			scenes: [
				{
					id: 'hook',
					fromFrame: 0,
					durationFrames: 240,
					captions: [
						{text: 'Máu nhỏ xuống bậc thềm.', startMs: 0, endMs: 2000},
					],
				},
			],
		}),
	);
	const sheet = (audience, diff) =>
		[
			'# Tập thử',
			'',
			'## Hồ sơ phát hành YouTube',
			'',
			`- **Đối tượng:** ${audience}`,
			'- **Giới hạn độ tuổi:** Không — không có hình đồ họa',
			'- **Công bố AI:** Không — hoạt hình phi hiện thực',
			'- **Giọng đọc:** giọng thu của người dùng',
			'- **Nhạc và hiệu ứng:** tạo offline',
			'- **Font và hình:** Be Vietnam Pro (OFL); hình vẽ bằng code',
			`- **Khác biệt với các tập trước:** ${diff}`,
			'- **Tiêu đề:** Ngọn Đèn Thứ Ba (truyện ma giả tưởng)',
			'- **Thumbnail:** khung 120, ngọn đèn trên bậu',
			'- **Nhãn giả tưởng:** dòng đầu mô tả',
			'- **Tự đánh giá quảng cáo:** Ngôn ngữ: không; Bạo lực: nhẹ; Người lớn: không; Gây sốc: không; Chủ đề nhạy cảm: không',
			'- **Mốc cần xem lại:** 00:00 bậc thềm',
			'',
			'## Phân cảnh',
		].join('\n');
	const run = () =>
		cli('check-release', readme, '--story', story, '--json', report);
	writeFileSync(readme, sheet('Dành cho trẻ em — hoạt hình', '…'));
	const bad = run();
	assert.equal(bad.status, 1, bad.stderr);
	assert.match(bad.stdout, /Khác biệt với các tập trước:\*\* chưa điền/);
	assert.match(bad.stdout, /Dành cho trẻ em” nhưng phụ đề có 1 từ/);
	assert.match(bad.stdout, /00:00\.0 hook#1: nhóm bạo lực.*“máu”.*15 s đầu/);
	writeFileSync(
		readme,
		sheet(
			'Không dành cho trẻ em — truyện ma',
			'mâu thuẫn mới; kết cục mở; bối cảnh bến đò',
		),
	);
	const good = run();
	assert.equal(good.status, 0, good.stdout);
	const json = JSON.parse(readFileSync(report, 'utf8'));
	assert.equal(json.errors.length, 0);
	assert.equal(json.hits[0].word, 'máu');
	writeFileSync(readme, '# Không có hồ sơ\n');
	const missing = run();
	assert.equal(missing.status, 1);
	assert.match(missing.stdout, /Thiếu mục "## Hồ sơ phát hành YouTube"/);
});

test('audit phân biệt trình dò lỗi với truy vấn hợp lệ không có kết quả', (t) => {
	const dir = scratch(t);
	const result = cli('audit-skill', '--finder', join(dir, 'not-installed.mjs'));
	assert.notEqual(result.status, 0);
	assert.match(result.stderr, /Không đo được truy vấn/);
});

test('cue-frames đổi câu kể thành khung giữa câu theo mốc cảnh', (t) => {
	const dir = scratch(t);
	const file = join(dir, 'narration.json');
	const cue = (text, startMs, endMs) => ({
		text,
		startMs,
		endMs,
		timestampMs: null,
		confidence: null,
	});
	writeFileSync(
		file,
		JSON.stringify({
			fps: 24,
			scenes: [
				{
					id: 'a',
					fromFrame: 0,
					durationFrames: 48,
					captions: [cue('Một', 0, 1000)],
				},
				{
					id: 'b',
					fromFrame: 48,
					durationFrames: 96,
					captions: [cue('Hai\nba', 500, 1500), cue('Bốn', 2000, 3000)],
				},
			],
		}),
	);
	const rows = cli('cue-frames', file);
	assert.equal(rows.status, 0, rows.stderr);
	assert.match(rows.stdout, /^\s+12\s+a#1\s+Một$/m);
	assert.match(rows.stdout, /^\s+72\s+b#1\s+Hai \/ ba$/m);
	const list = cli(
		'cue-frames',
		file,
		'--list',
		'--scene',
		'b',
		'--at',
		'start',
	);
	assert.equal(list.stdout.trim(), '60,96');
});
