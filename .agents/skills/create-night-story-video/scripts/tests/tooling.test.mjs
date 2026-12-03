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

test('audit tự dò mọi phim dùng lib, bắt phim lệch khung và import chéo', (t) => {
	const dir = scratch(t);
	const film = (name, width, extra) => {
		mkdirSync(join(dir, name));
		writeFileSync(
			join(dir, name, 'entry.tsx'),
			`import {registerRoot, Composition} from 'remotion';\nimport {InkStage} from '../lib/illustrated-story/InkStage';\n${extra}\nregisterRoot(() => <Composition id="${name}" width={${width}} height={${width === 1024 ? 576 : 1080}} fps={24} durationInFrames={1} component={InkStage} />);\n`,
		);
	};
	mkdirSync(join(dir, 'lib'));
	film('Good', 1024, '');
	film('Wide', 1920, "import {Leaf} from '../Good/Set';");
	const result = cli('audit-skill', '--no-bench', '--films-root', dir);
	assert.equal(result.status, 1, result.stdout);
	assert.match(result.stdout, /Phim Good .*1024×576 @ 24 ✓/);
	assert.match(result.stdout, /✗ Phim Wide .*1920×1080.*lệch khung/);
	assert.match(result.stdout, /Import chéo giữa thư mục phim: 1 dòng/);
	assert.match(result.stdout, /Wide\/entry\.tsx → Good\//);
});

test('shot-plan đo kế hoạch góc máy và xuất khung giữa mỗi góc', (t) => {
	const dir = scratch(t);
	const cue = (startMs, endMs) => ({
		text: 'x',
		startMs,
		endMs,
		timestampMs: null,
		confidence: null,
	});
	// 24 fps; one set held 120 s at eye level with a single shot size.
	const story = {
		yard: {
			frames: 24 * 120,
			shots: [
				{
					lens: 'yard.a',
					picture: 'Trung hai người đứng nói',
					first: 0,
					last: 0,
				},
				{lens: 'yard.b', picture: 'Trung Thơm nhìn sang', first: 1, last: 1},
			],
			captions: [cue(0, 60000), cue(60000, 120000)],
		},
		road: {
			frames: 24 * 20,
			shots: [
				{
					lens: 'road.wide',
					picture: 'Toàn con đường, góc thấp qua cỏ',
					first: 0,
					last: 0,
				},
				{lens: 'road.hand', picture: 'Đặc tả bàn tay', first: 1, last: 1},
			],
			captions: [cue(0, 10000), cue(10000, 20000)],
		},
	};
	const file = join(dir, 'story.mjs');
	writeFileSync(
		file,
		`export const fps = 24;\nexport const story = ${JSON.stringify(story)};\n`,
	);
	const plan = cli('shot-plan', file, '--json', join(dir, 'plan.json'));
	assert.equal(plan.status, 1, plan.stdout);
	assert.match(plan.stdout, /4 góc/);
	assert.match(
		plan.stdout,
		/bối cảnh “yard” liền 120 s .*1 cỡ cảnh, 0 kiểu góc.*đơn điệu/,
	);
	assert.match(plan.stdout, /giữ 60 s/);
	const json = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8'));
	assert.deepEqual(
		json.shots.map((s) => [s.size, s.angle]),
		[
			['trung', null],
			['trung', null],
			['toàn', 'thấp'],
			['đặc tả', null],
		],
	);
	const frames = cli('shot-plan', file, '--frames');
	assert.equal(frames.status, 0, frames.stderr);
	assert.equal(frames.stdout.trim(), '720,2160,3000,3240');
});

test('motion helpers: key pose, anticipation, lag, settle và miệng theo câu nói', async () => {
	const m = await import(
		new URL(
			'../../../../../packages/example/src/lib/illustrated-story/motion.ts',
			import.meta.url,
		).href
	);
	const track = [
		[0, 0, 'back'],
		[1, 10, 'out'],
		[2, 10],
	];
	assert.equal(m.keys(-1, track), 0);
	assert.ok(m.keys(0.2, track) < 0, 'back phải lùi trước khi đi');
	assert.equal(m.keys(1, track), 10);
	assert.equal(m.keys(5, track), 10);
	assert.equal(m.lag(1.1, track, 0.1), m.keys(1, track));
	assert.equal(m.settle(0.5, 1, 4), 0);
	assert.ok(Math.abs(m.settle(1.05, 1, 4)) > 0.5);
	assert.ok(Math.abs(m.settle(3, 1, 4)) < 0.01);
	const speech = [{start: 1, end: 2}];
	assert.equal(m.talk(0.5, speech, 3), 0);
	const open = Array.from({length: 24}, (_, i) =>
		m.talk(1.1 + i / 24, speech, 3),
	);
	assert.ok(
		Math.max(...open) > 0.7 && Math.min(...open) < 0.5,
		'miệng phải đóng mở',
	);
	assert.notDeepEqual(
		open.slice(0, 6),
		Array.from({length: 6}, (_, i) => m.talk(1.1 + i / 24, speech, 9)),
	);
	assert.throws(() => m.keys(0, []));
	const windows = m.speechWindows(
		[
			{startMs: 0, endMs: 1000},
			{startMs: 1500, endMs: 3000},
		],
		[1],
	);
	assert.deepEqual(windows, [{start: 1.46, end: 3}]);
	assert.throws(() => m.speechWindows([], [0]));
	const closed = Array.from({length: 240}, (_, i) => m.blinkAt(i / 24, 5));
	const blinks = closed.filter((c, i) => c && !closed[i - 1]).length;
	assert.ok(blinks >= 2 && blinks <= 4, `chớp ${blinks} lần trong 10 s`);
	assert.notDeepEqual(
		closed,
		Array.from({length: 240}, (_, i) => m.blinkAt(i / 24, 6)),
	);
});

test('new-episode tạo khung 1024×576 có kế hoạch góc máy và chặn phát hành khi chưa điền', (t) => {
	const dir = scratch(t);
	const args = [
		'--root',
		dir,
		'--folder',
		'DenDau',
		'--comp',
		'NgonDenThuBa',
		'--slug',
		'den-dau',
		'--title',
		'Ngọn Đèn Thứ Ba',
		'--sets',
		'yard,road',
	];
	const made = cli('new-episode', ...args);
	assert.equal(made.status, 0, made.stderr);
	const read = (f) => readFileSync(join(dir, 'DenDau', f), 'utf8');
	assert.match(read('entry.tsx'), /width=\{1024\}\s+height=\{576\}/);
	assert.match(read('story.ts'), /createScript<Lens>\(narratedPacing\)/);
	assert.match(read('story.ts'), /'yard\.low',\s+'Trung thấp nhìn lên/);
	assert.match(read('Yard.tsx'), /CameraRig/);
	assert.match(read('Yard.tsx'), /mouth: place\.silhouette \? 0 : talk/);
	// lip-sync follows night-audio mouth data, falling back to talk() in drafts
	assert.match(read('Yard.tsx'), /talkSynced\(t, mouth, speech, seed\)/);
	assert.match(read('Yard.tsx'), /mouth=\{scene\.mouth\?\.\[voices\.lead\]\}/);
	const soundPlan = JSON.parse(read('sound-plan.json'));
	assert.equal(soundPlan.episode, 'den-dau');
	assert.equal(soundPlan.assets.air.source, 'procedural');
	assert.match(read('README.md'), /from-story .*story\.ts --episode den-dau/);
	assert.match(read('README.md'), /ELEVENLABS_VOICE_ID/);
	assert.match(read('README.md'), /--confirm-spend/);
	assert.doesNotMatch(read('Film.tsx'), /TaySon/);
	const again = cli('new-episode', ...args);
	assert.equal(again.status, 2);
	assert.match(again.stderr, /đã tồn tại/);
	const release = cli(
		'check-release',
		join(dir, 'DenDau', 'README.md'),
		'--show',
		'0',
	);
	assert.equal(release.status, 1);
	assert.match(release.stdout, /hồ sơ chưa đạt/);
	const bad = cli(
		'new-episode',
		'--root',
		dir,
		'--folder',
		'x',
		'--comp',
		'A',
		'--slug',
		'a',
		'--title',
		'T',
	);
	assert.equal(bad.status, 2);
});

test('series-check bắt mô-típ lặp và tên tập cùng mở đầu giữa các tập', (t) => {
	const dir = scratch(t);
	const episode = (folder, title, lines, inserts) => {
		mkdirSync(join(dir, folder));
		const cue = (text, i) => ({text, startMs: i * 1000, endMs: i * 1000 + 900});
		const story = {
			a: {
				frames: 240,
				captions: lines.map(cue),
				shots: [
					{
						lens: `yard.${folder}`,
						picture: 'Toàn',
						first: 0,
						last: lines.length - 1,
					},
				],
			},
		};
		writeFileSync(
			join(dir, folder, 'story.ts'),
			`export const title = ${JSON.stringify(title)};\nexport const story = ${JSON.stringify(story)};\n`,
		);
		writeFileSync(
			join(dir, folder, 'Scene.tsx'),
			'<HandInsert />\n'.repeat(inserts),
		);
	};
	episode(
		'SagaOne',
		'Tay Không Vỡ Đá',
		['Hắn bước vào sân nhà họ Hồ lúc trời tối.'],
		2,
	);
	episode(
		'SagaTwo',
		'Tay Không Bắt Hổ',
		['Một con hổ nằm dưới gốc cây đa già.'],
		6,
	);
	const result = spawnSync(
		'bun',
		[
			join(scripts, 'series-check.mjs'),
			'--root',
			dir,
			'--prefix',
			'Saga',
			'--new',
			'SagaTwo',
		],
		{cwd: repo, encoding: 'utf8', timeout: 30_000},
	);
	if (result.error) return t.skip('không có bun');
	assert.equal(result.status, 1, result.stdout);
	assert.match(result.stdout, /SagaTwo: cảnh chèn HandInsert ×6/);
	assert.match(result.stdout, /tên tập cùng mở đầu “tay không”/);
	assert.doesNotMatch(result.stdout, /✗ SagaOne: cảnh chèn/);
});

test('check-loudness --fix-out ghi tệp mới đạt mục tiêu, không ghi đè bản gốc', (t) => {
	const probe = spawnSync('ffmpeg', ['-version'], {encoding: 'utf8'});
	if (probe.error) return t.skip('không có ffmpeg trên PATH');
	const dir = scratch(t);
	const source = join(dir, 'quiet.wav');
	spawnSync('ffmpeg', [
		'-hide_banner',
		'-loglevel',
		'error',
		'-y',
		'-f',
		'lavfi',
		'-i',
		'sine=frequency=330:duration=8',
		'-af',
		'volume=-6dB',
		source,
	]);
	const before = readFileSync(source);
	const fixed = join(dir, 'fixed.wav');
	const run = cli('check-loudness', source, '--fix-out', fixed);
	assert.equal(run.status, 0, run.stdout + run.stderr);
	assert.match(run.stdout, /Đã ghi bản chuẩn hóa: .*· đạt/);
	assert.deepEqual(readFileSync(source), before);
	const twice = cli('check-loudness', source, '--fix-out', fixed);
	assert.notEqual(twice.status, 0);
	assert.match(twice.stderr, /đã tồn tại/);
	const self = cli('check-loudness', source, '--fix-out', source);
	assert.notEqual(self.status, 0);
});

test('check-loudness đo LUFS/đỉnh và báo mix quá nhỏ', (t) => {
	const probe = spawnSync('ffmpeg', ['-version'], {encoding: 'utf8'});
	if (probe.error) return t.skip('không có ffmpeg trên PATH');
	const dir = scratch(t);
	const make = (name, volume) => {
		const out = join(dir, name);
		const r = spawnSync('ffmpeg', [
			'-hide_banner',
			'-loglevel',
			'error',
			'-y',
			'-f',
			'lavfi',
			'-i',
			'sine=frequency=440:duration=6',
			'-af',
			`volume=${volume}dB`,
			out,
		]);
		assert.ifError(r.error);
		return out;
	};
	const quiet = cli('check-loudness', make('quiet.wav', -24));
	assert.equal(quiet.status, 1, quiet.stdout);
	assert.match(quiet.stdout, /tăng gain toàn mix/);
	const ok = cli(
		'check-loudness',
		// ffmpeg's sine source is -18 dBFS; +7 dB lands near -15 LUFS.
		make('ok.wav', 7),
		// Negative numbers need the = form; parseArgs reads "-14" as a flag.
		'--target=-14',
		'--tolerance=3',
	);
	assert.equal(ok.status, 0, ok.stdout);
});
