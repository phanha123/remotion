import {z} from 'zod';
import {fps, sceneIds, story, type StoryId} from './story';

export const slug = 'chet-o-tuong-lai';
const frames = z.number().int().positive();
const ms = z.number().finite().nonnegative();

const sceneSchema = z.object({
	id: z.enum(sceneIds),
	fromFrame: z.number().int().nonnegative(),
	durationFrames: frames,
	captions: z.array(
		z.object({
			text: z.string().min(1),
			startMs: ms,
			endMs: ms,
			timestampMs: z.null(),
			confidence: z.null(),
		}),
	),
	voice: z
		.object({
			file: z.string().regex(/^voice\/[a-f0-9]{16}\/[A-Za-z]+\.mp3$/),
			from: z.number().int().nonnegative(),
			frames,
		})
		.nullable(),
});

export type Scene = z.infer<typeof sceneSchema>;
export type SceneProps = {scene: Scene};

export const narrationSchema = z
	.object({
		fps: z.literal(fps),
		release: z.string().regex(/^[a-f0-9]{16}$/),
		durationFrames: frames,
		scenes: z.array(sceneSchema),
	})
	.superRefine(({release, scenes, durationFrames}, ctx) => {
		let from = 0;
		if (scenes.length !== sceneIds.length) {
			ctx.addIssue({code: 'custom', message: 'Bản thu thiếu hoặc thừa cảnh.'});
			return;
		}
		for (const [i, scene] of scenes.entries()) {
			const expected = story[sceneIds[i]];
			const maxMs = (scene.durationFrames * 1000) / fps;
			let end = 0;
			const validCues =
				scene.captions.length === expected.captions.length &&
				scene.captions.every((cue, j) => {
					const valid =
						cue.text === expected.captions[j].text &&
						cue.startMs >= end &&
						cue.endMs >= cue.startMs + 1000 / fps &&
						cue.endMs <= maxMs;
					end = cue.endMs;
					return valid;
				});
			const validVoice =
				expected.captions.length === 0
					? scene.voice === null && scene.durationFrames === expected.frames
					: scene.voice !== null &&
						scene.voice.file === `voice/${release}/${scene.id}.mp3` &&
						scene.voice.from + scene.voice.frames <= scene.durationFrames;
			if (
				scene.id !== sceneIds[i] ||
				scene.fromFrame !== from ||
				!validCues ||
				!validVoice
			) {
				ctx.addIssue({
					code: 'custom',
					path: ['scenes', i],
					message: `Bản thu không khớp cảnh ${sceneIds[i]}.`,
				});
			}
			from += scene.durationFrames;
		}
		if (from !== durationFrames)
			ctx.addIssue({
				code: 'custom',
				message: 'Tổng số khung bản thu không khớp.',
			});
	});

export type Narration = z.infer<typeof narrationSchema>;

let from = 0;
export const draftScenes: Scene[] = sceneIds.map((id) => {
	const {frames: durationFrames, captions} = story[id];
	const scene = {id, fromFrame: from, durationFrames, captions, voice: null};
	from += durationFrames;
	return scene;
});
export const draftFrames = from;

export const sceneAt = (scenes: Scene[], id: StoryId): Scene => {
	const scene = scenes.find((s) => s.id === id);
	if (!scene) throw new Error(`Thiếu cảnh ${id}`);
	return scene;
};

// Khung cục bộ đầu tiên nơi phụ đề này xuất hiện.
export const cueFrame = (scene: Scene, i: number) => {
	const cue = scene.captions[i];
	if (!cue) throw new Error(`Thiếu mốc ${scene.id}#${i + 1}`);
	return Math.ceil((cue.startMs * fps) / 1000 - 1e-8);
};
