// YouTube release preflight for an episode README. Read-only: no rendering,
// no network. Run with Bun so a TypeScript story module can be imported:
//   bun .agents/skills/create-night-story-video/scripts/check-release.mjs packages/example/src/<Series>/README.md --story packages/example/src/<Series>/story.ts
// Errors: the "Hồ sơ phát hành YouTube" sheet is missing, incomplete, or
// contradicts itself. Warnings: risky words in subtitles/title, with times, for
// a human to review. Neither replaces watching the film or YouTube's review.
import {readFileSync, writeFileSync} from 'node:fs';
import {isAbsolute, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {daSuQuan} from './da-su-quan.mjs';

const {values, positionals} = parseArgs({
	allowPositionals: true,
	options: {
		help: {type: 'boolean'},
		story: {type: 'string'},
		export: {type: 'string'},
		'intro-seconds': {type: 'string', default: '15'},
		show: {type: 'string', default: '20'},
		json: {type: 'string'},
	},
});
if (values.help || positionals.length !== 1) {
	console.log(
		'Usage: bun check-release.mjs <README.md> [--story story.ts|narration.json] [--export name] [--intro-seconds 15] [--show 20] [--json out.json]',
	);
	process.exit(values.help ? 0 : 2);
}
const abs = (file) => (isAbsolute(file) ? file : resolve(process.cwd(), file));
const introSeconds = Number(values['intro-seconds']);
const show = Number(values.show);
if (!(introSeconds >= 0) || !Number.isSafeInteger(show) || show < 0)
	throw new Error('--intro-seconds phải ≥ 0 và --show là số nguyên ≥ 0.');

const heading = 'Hồ sơ phát hành YouTube';
const voiceField = 'Giọng kể AI';
const descriptionField = 'Mô tả YouTube';
const fields = [
	'Đối tượng',
	'Giới hạn độ tuổi',
	'Công bố AI',
	'Giọng đọc',
	'Nhạc và hiệu ứng',
	'Font và hình',
	'Khác biệt với các tập trước',
	'Tiêu đề',
	'Thumbnail',
	'Nhãn giả tưởng',
	'Tự đánh giá quảng cáo',
	'Mốc cần xem lại',
];
const adCategories = [
	'Ngôn ngữ',
	'Bạo lực',
	'Người lớn',
	'Gây sốc',
	'Chủ đề nhạy cảm',
];
// Words that often move an ad-suitability decision. A hit is a prompt to look
// at the frame and context, not a verdict: "xương" in a ghost story is fine.
const lexicon = {
	'bạo lực, thương tích': [
		'máu',
		'máu me',
		'chém',
		'giết',
		'xác chết',
		'thi thể',
		'tử thi',
		'ruột',
		'nội tạng',
		'gãy xương',
		'lột da',
		'xẻ thịt',
		'mổ bụng',
		'chặt đầu',
		'cắt cổ',
		'vết thương',
	],
	'tự hại': ['tự tử', 'tự sát', 'treo cổ', 'tự hại', 'rạch tay'],
	'tình dục': ['hiếp', 'cưỡng hiếp', 'khỏa thân', 'làm tình'],
	'tục tĩu': ['địt', 'đéo', 'đụ', 'lồn', 'cặc', 'đĩ', 'đm', 'vcl'],
};
const matchers = Object.entries(lexicon).map(([group, words]) => ({
	group,
	regex: new RegExp(
		`(?<![\\p{L}\\p{N}])(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`,
		'giu',
	),
}));
const scan = (text) =>
	matchers.flatMap(({group, regex}) =>
		[...text.normalize('NFC').toLowerCase().matchAll(regex)].map((m) => ({
			group,
			word: m[1],
		})),
	);

const errors = [];
const warnings = [];
const readme = readFileSync(abs(positionals[0]), 'utf8').replace(
	/\r\n?/g,
	'\n',
);
const start = readme.search(new RegExp(`^##\\s+${heading}\\s*$`, 'm'));
const sheet = {};
if (start < 0) {
	errors.push(
		`Thiếu mục "## ${heading}". Mẫu ở references/youtube-policy.md#6-hồ-sơ-phát-hành-đặt-trong-readme-của-tập`,
	);
} else {
	const rest = readme.slice(start).split('\n').slice(1);
	const end = rest.findIndex((line) => /^#{1,2}\s/.test(line));
	const section = end < 0 ? rest : rest.slice(0, end);
	const branded = section.some((line) => line.trim() === daSuQuan.marker);
	for (const line of section) {
		const m = /^\s*[-*]\s+\*\*([^*]+?):\*\*\s*(.*)$/.exec(line);
		if (m) sheet[m[1].trim()] = m[2].trim();
	}
	const placeholder =
		/^(?:|…|\.\.\.|-|todo|tbd|\?+|chưa|chưa rõ|cần điền)$|<[^>]*>|…(?:\s*;|\s*$)/i;
	for (const field of branded
		? [...fields, voiceField, descriptionField]
		: fields) {
		const value = sheet[field];
		if (value === undefined) errors.push(`Thiếu mục **${field}:**`);
		else if (placeholder.test(value))
			errors.push(`**${field}:** chưa điền (“${value}”)`);
	}
	const choice = (field, options) => {
		const value = sheet[field];
		if (value === undefined) return null;
		const [selection, ...reason] = value.split('—');
		const picked = options.find((option) => option === selection.trim());
		if (!picked)
			errors.push(`**${field}:** phải bắt đầu bằng ${options.join(' hoặc ')}`);
		else if (!reason.join('—').trim())
			errors.push(`**${field}:** thiếu lý do sau dấu “—”`);
		return picked ?? null;
	};
	sheet._audience = choice('Đối tượng', [
		'Không dành cho trẻ em',
		'Dành cho trẻ em',
	]);
	choice('Giới hạn độ tuổi', ['Có', 'Không']);
	choice('Công bố AI', ['Có', 'Không']);
	if (branded) {
		const aiNarration = choice(voiceField, ['Có', 'Không']);
		const description = sheet[descriptionField];
		if (description !== undefined && !placeholder.test(description)) {
			const hasVoiceNotice = description
				.normalize('NFC')
				.includes(daSuQuan.voiceNotice);
			if (aiNarration === 'Có' && !hasVoiceNotice)
				errors.push(
					`**${descriptionField}:** có giọng AI nhưng thiếu câu “${daSuQuan.voiceNotice}”`,
				);
			if (aiNarration === 'Không' && hasVoiceNotice)
				errors.push(
					`**${descriptionField}:** ghi dùng giọng AI nhưng **${voiceField}:** là Không.`,
				);
		}
	}
	const ads = sheet['Tự đánh giá quảng cáo'];
	if (ads !== undefined)
		for (const category of adCategories)
			if (!ads.includes(category))
				errors.push(`**Tự đánh giá quảng cáo:** thiếu nhóm “${category}”`);
	const diff = sheet['Khác biệt với các tập trước'];
	if (diff !== undefined && diff.split(';').filter((s) => s.trim()).length < 3)
		errors.push(
			'**Khác biệt với các tập trước:** cần ít nhất 3 ý, ngăn bằng “;” (mâu thuẫn, kết cục, bối cảnh, cơ chế kể…)',
		);
	const title = sheet['Tiêu đề'];
	if (title !== undefined) {
		if ([...title].length > 100)
			errors.push(
				`**Tiêu đề:** ${[...title].length} ký tự (YouTube tối đa 100)`,
			);
		for (const hit of scan(title))
			warnings.push(`Tiêu đề có từ nhóm ${hit.group}: “${hit.word}”`);
	}
}

// Subtitles: absolute time of every risky cue, flagged harder in the intro.
let hits = [];
if (values.story) {
	const path = abs(values.story);
	let fps;
	let scenes;
	if (path.endsWith('.json')) {
		const data = JSON.parse(readFileSync(path, 'utf8'));
		if (!Array.isArray(data?.scenes))
			throw new Error('narration.json thiếu scenes.');
		fps = data.fps;
		let from = 0;
		scenes = data.scenes.map((scene, i) => {
			const item = {
				id: scene.id ?? `scene-${i + 1}`,
				from: scene.fromFrame ?? from,
				captions: scene.captions ?? [],
			};
			from = item.from + (scene.durationFrames ?? 0);
			return item;
		});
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
		let from = 0;
		scenes = Object.entries(module[name]).map(([id, beat]) => {
			const item = {id, from, captions: beat.captions};
			from += beat.frames;
			return item;
		});
	}
	const clock = (seconds) => {
		const m = Math.floor(seconds / 60);
		const s = seconds - m * 60;
		return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
	};
	for (const scene of scenes)
		scene.captions.forEach((caption, index) => {
			const seconds = scene.from / fps + caption.startMs / 1000;
			for (const hit of scan(String(caption.text ?? '')))
				hits.push({
					...hit,
					where: `${scene.id}#${index + 1}`,
					seconds: Number(seconds.toFixed(2)),
					time: clock(seconds),
					intro: seconds < introSeconds,
				});
		});
	for (const hit of hits)
		warnings.push(
			`${hit.time} ${hit.where}: nhóm ${hit.group} “${hit.word}”${hit.intro ? ` (trong ${introSeconds} s đầu: xem kỹ, tránh dùng làm móc)` : ''}`,
		);
	if (sheet._audience === 'Dành cho trẻ em' && hits.length)
		errors.push(
			`Chọn “Dành cho trẻ em” nhưng phụ đề có ${hits.length} từ thuộc nhóm rủi ro; nội dung gia đình có chủ đề người lớn bị Community Guidelines cấm`,
		);
} else {
	warnings.push('Chưa dò phụ đề: thêm --story <story.ts | narration.json>.');
}

console.log(
	`${positionals[0]}: hồ sơ ${errors.length ? 'chưa đạt' : 'đủ'} · lỗi ${errors.length} · cần xem ${warnings.length}`,
);
for (const item of errors) console.log(`  ✗ ${item}`);
for (const item of warnings.slice(0, show)) console.log(`  ⚠ ${item}`);
if (warnings.length > show)
	console.log(`  … thêm ${warnings.length - show} mục (--show N)`);
if (values.json) {
	delete sheet._audience;
	writeFileSync(
		abs(values.json),
		`${JSON.stringify({readme: positionals[0], sheet, errors, warnings, hits}, null, 2)}\n`,
	);
}
process.exitCode = errors.length ? 1 : 0;
