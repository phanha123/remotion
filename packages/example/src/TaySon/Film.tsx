import {Audio} from '@remotion/media';
import {TransitionSeries} from '@remotion/transitions';
import type {FC} from 'react';
import {AbsoluteFill, staticFile, Track} from 'remotion';
import {z} from 'zod';
import {CastMotion} from '../lib/illustrated-story/CastMotion';
import {StoryCaptionTrack} from '../lib/illustrated-story/StoryCaptionTrack';
import {ChapterCard} from './ChapterCard';
import {Forest} from './Forest';
import {Heritage} from './Heritage';
import {KienMy} from './KienMy';
import {Laboratory} from './Laboratory';
import {buildAudio, clipVolume} from './sound';
import {story, type StoryId} from './story';
import {TimeCrossing} from './TimeCrossing';
import {draftScenes, narrationSchema, slug, type SceneProps} from './timeline';

export const asset = (path: string) => staticFile(`${slug}/${path}`);
export const filmSchema = z.object({
	showCaptions: z.boolean(),
	playNarration: z.boolean(),
	playSound: z.boolean(),
	soundReady: z.boolean(),
	narration: narrationSchema.nullable(),
});
export type FilmProps = z.infer<typeof filmSchema>;

const cut: Record<StoryId, FC<SceneProps>> = {
	hookLab: Laboratory,
	hookPursuit: Forest,
	hookIdentity: Forest,
	title: ChapterCard,
	alarm: Laboratory,
	core: Laboratory,
	evacuate: Laboratory,
	console: Laboratory,
	door: Laboratory,
	sync: Laboratory,
	deadline: Laboratory,
	upload: Laboratory,
	whiteout: Laboratory,
	rewind: TimeCrossing,
	transfer: TimeCrossing,
	wake: Forest,
	palm: Forest,
	breath: Forest,
	fiveSteps: Forest,
	signal: Forest,
	brothers: Forest,
	leap: Forest,
	slowTime: Forest,
	collision: Forest,
	injury: Forest,
	silence: Forest,
	aftermath: Forest,
	recognition: Heritage,
	memory: Heritage,
	choice: Heritage,
	name: Heritage,
	history: Heritage,
	numbers: Heritage,
	shoulder: Heritage,
	request: Heritage,
	horizon: Heritage,
	rewrite: Heritage,
	survey: Heritage,
	returnRoad: KienMy,
	village: KienMy,
	end: ChapterCard,
};

export const Film: FC<FilmProps> = ({
	showCaptions,
	playNarration,
	playSound,
	soundReady,
	narration,
}) => {
	const scenes = narration?.scenes ?? draftScenes;
	const sound = playSound && soundReady ? buildAudio(scenes) : null;
	return (
		<AbsoluteFill style={{backgroundColor: '#111a17', overflow: 'hidden'}}>
			<CastMotion.Provider value="grounded">
				<TransitionSeries name="Dựng cảnh · Tây Sơn">
					{scenes.map((scene) => {
						const Visual = cut[scene.id];
						return (
							<TransitionSeries.Sequence
								key={scene.id}
								name={story[scene.id].name}
								durationInFrames={scene.durationFrames}
							>
								<Visual scene={scene} />
								{showCaptions && scene.captions.length > 0 ? (
									<StoryCaptionTrack name="Phụ đề" captions={scene.captions} />
								) : null}
								{playNarration && scene.voice ? (
									<Audio
										name="Lời kể"
										src={asset(scene.voice.file)}
										from={scene.voice.from}
										durationInFrames={scene.voice.frames}
									/>
								) : null}
							</TransitionSeries.Sequence>
						);
					})}
				</TransitionSeries>
			</CastMotion.Provider>
			{sound ? (
				<>
					<Track name="Nhạc nền">
						{sound.music.map((clip) => (
							<Audio
								key={clip.name}
								name={clip.name}
								src={asset(`${clip.file}.mp3`)}
								from={clip.from}
								durationInFrames={clip.duration}
								volume={clipVolume(clip, playNarration ? sound.speaking : [])}
							/>
						))}
					</Track>
					<Track name="Không khí">
						{sound.air.map((clip) => (
							<Audio
								key={clip.name}
								name={clip.name}
								src={asset(`${clip.file}.mp3`)}
								from={clip.from}
								durationInFrames={clip.duration}
								volume={clipVolume(clip, [])}
							/>
						))}
					</Track>
					<Track name="Hiệu ứng">
						{sound.effects.map((clip) => (
							<Audio
								key={clip.name}
								name={clip.name}
								src={asset(`${clip.file}.mp3`)}
								from={clip.from}
								durationInFrames={clip.duration}
								volume={clip.level}
							/>
						))}
					</Track>
				</>
			) : null}
		</AbsoluteFill>
	);
};
