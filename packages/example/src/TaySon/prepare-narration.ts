// Offline only. Never imports the shared generator, reads a key or calls the network.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {
	mkdirSync,
	readFileSync,
	readdirSync,
	renameSync,
	writeFileSync,
} from 'node:fs';
import {join, resolve} from 'node:path';
import {z} from 'zod';
import {
	fps,
	leadFrames,
	sceneIds,
	spokenText,
	story,
	type StoryId,
} from './story';
import {narrationSchema, slug, type Scene} from './timeline';

// Reviewed take identifiers. A unique prefix is resolved to the full cache
// fingerprint; identity, provider and SHA-256 are checked against the sidecar.
const takes: Record<StoryId, string | null> = {
	hookLab: 'a487d758',
	hookPursuit: '698ea098',
	hookIdentity: '5937d38a',
	title: null,
	alarm: '1782d4d4',
	core: 'a09076fe',
	evacuate: 'bc1719e7',
	console: 'f7ed0f7a',
	door: 'd9d3a17d',
	sync: '76adb84a',
	deadline: 'f3494220',
	upload: '8a2331c7',
	whiteout: 'b4f3aae6',
	rewind: 'cfab724d',
	transfer: 'fd2e2db9',
	wake: 'c9f3a09e',
	palm: 'e49c5730',
	breath: '412807bc',
	fiveSteps: '481bca5a',
	signal: '89e5cba9',
	brothers: '192a80a9',
	leap: '2c645d39',
	slowTime: '26dcba90',
	collision: 'ef4cf1da',
	injury: '4da2fc96',
	silence: 'afc88daf',
	aftermath: '9bca20d9',
	recognition: 'b60b4fdc',
	memory: 'c5ede6b2',
	choice: '0fa04902',
	name: '1e4c44f5',
	history: '96577bac',
	numbers: '3fd7fc02',
	shoulder: '11d7ff68',
	request: '7054a99f',
	horizon: 'c7a3843d',
	rewrite: '4d5391c7',
	survey: '4a15014d',
	returnRoad: 'b221cbd1',
	village: '58c1d2e0',
	end: null,
};
const edited = new Set<StoryId>([
	'core',
	'slowTime',
	'collision',
	'injury',
	'silence',
]);
const approval =
	'16a9706122cba50519068e36f5cda0ee936087b3eda89afa1180b1f41265642c';
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const timings = z.array(z.number().finite().nonnegative());
const metaSchema = z.object({
	provider: z.literal('elevenlabs'),
	fingerprint: hash,
	audioSha256: hash,
	durationSeconds: z.number().finite().positive(),
	alignment: z.object({
		characters: z.array(z.string().length(1)),
		character_start_times_seconds: timings,
		character_end_times_seconds: timings,
	}),
});
const sha = (data: Buffer | string) =>
	createHash('sha256')
		.update(typeof data === 'string' ? data : new Uint8Array(data))
		.digest('hex');
const out = resolve(__dirname, '../../../../out');
const cache = join(out, 'voiceover', 'elevenlabs');
const assets = join(out, slug, 'public', slug);
const names = readdirSync(cache);
const shaFor = (prefix: string) => {
	const matches = names.filter(
		(name) => name.startsWith(prefix) && /^[a-f0-9]{64}\.mp3\.json$/.test(name),
	);
	if (matches.length !== 1)
		throw new Error(`Cache thiếu hoặc trùng fingerprint ${prefix}.`);
	return matches[0].slice(0, 64);
};
const verified = (key: string) => {
	const file = join(cache, `${key}.mp3`);
	const meta = metaSchema.parse(
		JSON.parse(readFileSync(`${file}.json`, 'utf8')),
	);
	if (meta.fingerprint !== key || sha(readFileSync(file)) !== meta.audioSha256)
		throw new Error(`Sai checksum cache ${key}.`);
	const {
		characters,
		character_start_times_seconds: starts,
		character_end_times_seconds: ends,
	} = meta.alignment;
	if (
		starts.length !== characters.length ||
		ends.length !== characters.length ||
		starts.some(
			(start, i) => start > ends[i] || (i > 0 && start < starts[i - 1]),
		)
	)
		throw new Error(`Mốc ký tự không hợp lệ ${key}.`);
	return {
		file,
		audioSha256: meta.audioSha256,
		length: meta.durationSeconds,
		text: characters.join(''),
		starts,
		ends,
	};
};

const speed = 0.94;
const filter = `atempo=${speed},highpass=f=65,acompressor=threshold=0.13:ratio=2.1:attack=9:release=115,volume=0.94,alimiter=limit=0.82:level=0`;
const second = (x: number) => x.toFixed(6);
const args = process.argv.slice(2);
if (args.length !== 1 || !['--dry-run', '--publish'].includes(args[0]))
	throw new Error('Dùng --dry-run hoặc --publish. Không có chế độ gọi API.');
const approved = z
	.object({voiceFingerprint: z.literal(approval), sampleFingerprint: hash})
	.parse(
		JSON.parse(
			readFileSync(
				join(cache, `${approval}.tay-son-future.approved.json`),
				'utf8',
			),
		),
	);
verified(approved.sampleFingerprint);

const jobs = sceneIds.map((id) => {
	const take = takes[id];
	const beat = story[id];
	if (take === null) {
		if (beat.captions.length) throw new Error(`Thiếu giọng cho ${id}.`);
		return null;
	}
	const key = shaFor(take);
	const raw = verified(key);
	let cursor = 0;
	const positions = beat.captions.map((cue) => {
		const text = spokenText(cue.text);
		const start = raw.text.indexOf(text, cursor);
		if (start < 0) throw new Error(`${id} không khớp cache: “${text}”`);
		const skipped = raw.text.slice(cursor, start).trim().length > 0;
		if (skipped && !edited.has(id))
			throw new Error(`Câu bị bỏ ngoài dựng ${id}.`);
		cursor = start + text.length;
		return {start, end: cursor - 1, skipped};
	});
	if (raw.text.slice(cursor).trim() && !edited.has(id))
		throw new Error(`Cache dư câu ở ${id}.`);
	const groups: {
		first: number;
		last: number;
		from: number;
		to: number;
		offset: number;
	}[] = [];
	for (const [i, pos] of positions.entries()) {
		if (i === 0 || pos.skipped)
			groups.push({
				first: i,
				last: i,
				from: Math.max(0, raw.starts[pos.start] - 0.045),
				to: 0,
				offset: 0,
			});
		else groups[groups.length - 1].last = i;
	}
	let length = 0;
	for (const g of groups) {
		g.to = Math.min(raw.length, raw.ends[positions[g.last].end] + 0.09);
		if (g.to <= g.from) throw new Error(`Điểm cắt không hợp lệ ${id}.`);
		g.offset = length;
		length += g.to - g.from;
	}
	console.log(
		`${id.padEnd(14)} ${key.slice(0, 12)} · ${second(length / speed)} s`,
	);
	return {id, key, raw, positions, groups, length};
});

const release = sha(
	JSON.stringify({
		approval,
		fps,
		leadFrames,
		format: 'mono-mp3-v1',
		filter,
		story,
		takes: jobs.map((j) => j && [j.key, j.raw.audioSha256, j.groups]),
	}),
).slice(0, 16);
console.log(
	`Release ${release} · ${jobs.filter(Boolean).length} clip khớp · không dùng mạng`,
);
if (args[0] === '--publish') {
	const folder = join(assets, 'voice', release);
	mkdirSync(folder, {recursive: true});
	let fromFrame = 0;
	const scenes: Scene[] = jobs.map((job, i) => {
		const id = sceneIds[i];
		const beat = story[id];
		if (job === null) {
			const scene = {
				id,
				fromFrame,
				durationFrames: beat.frames,
				captions: [],
				voice: null,
			};
			fromFrame += scene.durationFrames;
			return scene;
		}
		const {groups, positions, raw, length} = job;
		const clips = groups.map(
			(g, n) =>
				`[0:a]atrim=start=${second(g.from)}:end=${second(g.to)},asetpts=PTS-STARTPTS,afade=d=0.012,afade=t=out:st=${second(Math.max(0, g.to - g.from - 0.015))}:d=0.014[p${n}]`,
		);
		const inputs = groups.map((_, n) => `[p${n}]`).join('');
		const stitch =
			groups.length === 1 ? '' : `concat=n=${groups.length}:v=0:a=1,`;
		const target = join(folder, `${id}.mp3`);
		execFileSync('ffmpeg', [
			'-hide_banner',
			'-loglevel',
			'error',
			'-nostdin',
			'-y',
			'-i',
			raw.file,
			'-filter_complex',
			`${clips.join(';')};${inputs}${stitch}${filter}[voice]`,
			'-map',
			'[voice]',
			'-map_metadata',
			'-1',
			'-ac',
			'1',
			'-ar',
			'44100',
			'-b:a',
			'128k',
			target,
		]);
		const duration = Number(
			execFileSync(
				'ffprobe',
				[
					'-v',
					'error',
					'-of',
					'csv=p=0',
					'-show_entries',
					'format=duration',
					target,
				],
				{encoding: 'utf8'},
			).trim(),
		);
		if (
			!Number.isFinite(duration) ||
			Math.abs(duration - length / speed) > 0.12
		)
			throw new Error(`Thời lượng FFmpeg lệch ở ${id}.`);
		const voice = {
			file: `voice/${release}/${id}.mp3`,
			from: leadFrames,
			frames: Math.ceil(duration * fps),
		};
		const durationFrames = voice.from + voice.frames + beat.tail;
		const shifted = (value: number) =>
			(leadFrames * 1000) / fps + (value * 1000) / speed;
		const starts = positions.map((pos, k) => {
			const g = groups.find(({first, last}) => first <= k && k <= last)!;
			return Math.round(
				shifted(g.offset + Math.max(0, raw.starts[pos.start] - g.from - 0.045)),
			);
		});
		const captions = beat.captions.map((cue, k) => {
			const g = groups.find(({first, last}) => first <= k && k <= last)!;
			const end = shifted(
				g.offset + Math.min(g.to, raw.ends[positions[k].end]) - g.from,
			);
			const endMs = Math.min(
				starts[k + 1] ?? Math.floor((1000 * durationFrames) / fps),
				Math.round(Math.max(end + 150, starts[k] + 930)),
			);
			return {...cue, startMs: starts[k], endMs};
		});
		const scene = {id, fromFrame, durationFrames, captions, voice};
		fromFrame += durationFrames;
		return scene;
	});
	const manifest = narrationSchema.parse({
		fps,
		release,
		durationFrames: fromFrame,
		scenes,
	});
	const dest = join(assets, 'narration.json');
	writeFileSync(`${dest}.new`, `${JSON.stringify(manifest, null, 2)}\n`);
	renameSync(`${dest}.new`, dest);
	console.log(`${fromFrame} frames · ${dest}`);
}
