import {z} from 'zod';
import {range, smooth} from './art';
import {fps, type StoryId} from './story';
import {cueFrame, sceneAt, type Scene} from './timeline';

export const soundFiles = [
	'bed-awakening',
	'bed-reactor',
	'bed-crossing',
	'bed-canopy',
	'bed-legacy',
	'bed-home',
	'air-reactor',
	'air-cicadas',
	'air-embers',
	'fx-door',
	'fx-flash',
	'fx-wood',
	'fx-signal',
	'fx-birds',
	'fx-leap',
	'fx-thud',
	'fx-leaves',
] as const;
type Sound = (typeof soundFiles)[number];

export const soundSchema = z
	.object({
		version: z.literal(2),
		files: z.array(
			z.object({name: z.enum(soundFiles), frames: z.number().int().positive()}),
		),
	})
	.refine(
		({files}) =>
			files.length === soundFiles.length &&
			soundFiles.every((name) => files.some((file) => file.name === name)),
	);

type Clip = {
	file: Sound;
	name: string;
	from: number;
	duration: number;
	level: number;
	fade: number;
};

export const buildAudio = (scenes: Scene[]) => {
	const start = (id: StoryId) => sceneAt(scenes, id).fromFrame;
	const cue = (id: StoryId, i: number, shift = 0) =>
		start(id) + cueFrame(sceneAt(scenes, id), i) + shift;
	const end =
		scenes[scenes.length - 1].fromFrame +
		scenes[scenes.length - 1].durationFrames;
	const section = (
		file: Sound,
		name: string,
		from: number,
		to: number,
		level: number,
		fade: number,
	): Clip => ({file, name, from, duration: to - from, level, fade});
	const fx = (
		file: Sound,
		name: string,
		from: number,
		seconds: number,
		level: number,
	): Clip => ({
		file,
		name,
		from,
		duration: Math.round(seconds * fps),
		level,
		fade: 0,
	});
	return {
		music: [
			section('bed-awakening', 'Móc và tựa', 0, start('alarm'), 0.48, 25),
			section(
				'bed-reactor',
				'Lõi chạm ngưỡng',
				start('alarm'),
				cue('whiteout', 1, 9),
				0.45,
				22,
			),
			section(
				'bed-crossing',
				'Qua lỗ sâu',
				start('rewind'),
				start('wake') - 7,
				0.49,
				48,
			),
			section(
				'bed-canopy',
				'Nín thở',
				cue('wake', 4),
				cue('silence', 2),
				0.4,
				29,
			),
			section(
				'bed-legacy',
				'Ký ức và bản nháp',
				start('memory'),
				start('returnRoad'),
				0.48,
				39,
			),
			section(
				'bed-home',
				'Đường về Kiên Mỹ',
				start('returnRoad'),
				end,
				0.48,
				53,
			),
		],
		air: [
			section(
				'air-reactor',
				'Còi dưới mái vòm',
				start('alarm'),
				cue('whiteout', 1, 2),
				0.32,
				14,
			),
			section(
				'air-cicadas',
				'Ve và tán lá',
				start('wake') - 4,
				cue('silence', 2) + 9,
				0.36,
				9,
			),
			section(
				'air-embers',
				'Bìa rừng lúc tắt nắng',
				start('recognition'),
				start('end'),
				0.32,
				29,
			),
		],
		effects: [
			fx('fx-door', 'Cửa khép', cue('door', 4, 15), 1.06, 0.51),
			fx('fx-flash', 'Ánh sáng tới trước', cue('whiteout', 1, -4), 1.47, 0.51),
			fx('fx-wood', 'Mõ làng', cue('rewind', 5, 9), 0.92, 0.56),
			fx('fx-signal', 'Tín hiệu trong đầu', cue('signal', 0), 1.22, 0.47),
			fx('fx-birds', 'Đàn chim tán loạn', cue('brothers', 0, 7), 1.76, 0.5),
			fx('fx-leap', 'Cú vồ', cue('leap', 0, 5), 1.05, 0.6),
			fx('fx-leaves', 'Bóng lao ngang', start('collision') + 9, 1.14, 0.47),
			fx('fx-thud', 'Lưng chạm thân cây', cue('injury', 2, 5), 0.74, 0.5),
			fx('fx-thud', 'Vang ngoài khung', cue('silence', 0, 11), 0.74, 0.44),
			fx('fx-thud', 'Vang lần hai', cue('silence', 1, 6), 0.74, 0.39),
			fx('fx-thud', 'Vang cuối', cue('silence', 1, 32), 0.74, 0.31),
			fx(
				'fx-leaves',
				'Lá dưới chân trên mỏm đá',
				cue('recognition', 0, 3),
				1.14,
				0.4,
			),
			fx('fx-leaves', 'Vạt áo chuyển động', cue('shoulder', 2, 29), 0.55, 0.22),
		],
		// Keep the bed tucked down through the whole spoken take, not pumping in every short pause.
		speaking: scenes.flatMap((scene) =>
			scene.voice
				? [
						{
							from: scene.fromFrame + scene.voice.from,
							to: scene.fromFrame + scene.voice.from + scene.voice.frames,
						},
					]
				: [],
		),
	};
};

export const clipVolume =
	(clip: Clip, duck: ReturnType<typeof buildAudio>['speaking']) =>
	(frame: number) => {
		const f = frame + clip.from;
		const speech = duck.reduce(
			(value, {from, to}) =>
				Math.max(
					value,
					smooth(range(f, from - 8, from)) * smooth(range(to - f, -10, 0)),
				),
			0,
		);
		const ramp =
			clip.fade > 0
				? smooth(range(frame, 0, clip.fade)) *
					smooth(range(clip.duration - frame, 0, clip.fade))
				: 1;
		return clip.level * (1 - 0.58 * speech) * ramp;
	};
