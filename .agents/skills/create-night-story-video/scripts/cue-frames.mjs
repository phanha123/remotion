// Turn every narration cue into a frame to inspect, so picture is checked
// against what the voice is saying at that moment (not only cut points).
//   bun .agents/skills/create-night-story-video/scripts/cue-frames.mjs <story.ts | narration.json> [--at mid|start] [--scene id,id] [--list]
// Prints "frame  scene#cue  text" lines; --list prints only a comma list for
// render-keyframes --frames. Reads a story module (trusted, data-only) or a
// narration.json with {scenes:[{id, fromFrame, durationFrames, captions}]}.
import {readFileSync} from 'node:fs';
import {isAbsolute, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const {values, positionals} = parseArgs({
	allowPositionals: true,
	options: {
		help: {type: 'boolean'},
		at: {type: 'string', default: 'mid'},
		scene: {type: 'string'},
		export: {type: 'string'},
		list: {type: 'boolean'},
	},
});
if (
	values.help ||
	positionals.length !== 1 ||
	!['mid', 'start'].includes(values.at)
) {
	console.log(
		'Usage: bun cue-frames.mjs <story.ts | narration.json> [--at mid|start] [--scene id,id] [--export name] [--list]',
	);
	process.exit(values.help ? 0 : 2);
}
const path = isAbsolute(positionals[0])
	? positionals[0]
	: resolve(process.cwd(), positionals[0]);

let fps;
let scenes;
if (path.endsWith('.json')) {
	const data = JSON.parse(readFileSync(path, 'utf8'));
	fps = data.fps;
	scenes = data.scenes.map((s) => ({
		id: s.id,
		from: s.fromFrame,
		frames: s.durationFrames,
		captions: s.captions,
	}));
} else {
	const module = await import(pathToFileURL(path).href);
	const isCut = (v) =>
		v &&
		typeof v === 'object' &&
		!Array.isArray(v) &&
		Object.values(v).length > 0 &&
		Object.values(v).every(
			(b) => typeof b?.frames === 'number' && Array.isArray(b?.captions),
		);
	const cuts = Object.keys(module).filter((k) => isCut(module[k]));
	const name = values.export ?? (cuts.length === 1 ? cuts[0] : null);
	if (!isCut(module[name]))
		throw new Error(
			'Không thấy export {id: {frames, captions}}; dùng --export <tên>.',
		);
	fps = module.fps ?? 24;
	let from = 0;
	scenes = Object.entries(module[name]).map(([id, beat]) => {
		const scene = {id, from, frames: beat.frames, captions: beat.captions};
		from += beat.frames;
		return scene;
	});
}
const only = values.scene ? new Set(values.scene.split(',')) : null;
const rows = [];
for (const scene of scenes) {
	if (only && !only.has(scene.id)) continue;
	scene.captions.forEach((cue, i) => {
		const ms =
			values.at === 'mid' ? (cue.startMs + cue.endMs) / 2 : cue.startMs;
		const local = Math.min(
			scene.frames - 1,
			Math.ceil((ms * fps) / 1000 - 1e-8),
		);
		rows.push({
			frame: scene.from + local,
			where: `${scene.id}#${i + 1}`,
			text: cue.text.replace(/\s*\n\s*/g, ' / '),
		});
	});
}
if (values.list) console.log(rows.map((r) => r.frame).join(','));
else
	for (const r of rows)
		console.log(
			`${String(r.frame).padStart(6)}  ${r.where.padEnd(18)}  ${r.text}`,
		);
