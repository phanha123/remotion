import {
	Composition,
	registerRoot,
	type CalculateMetadataFunction,
} from 'remotion';
import {asset, Film, filmSchema, type FilmProps} from './Film';
import {buildAudio, soundSchema} from './sound';
import {fps} from './story';
import {draftFrames, draftScenes, narrationSchema} from './timeline';

const load: CalculateMetadataFunction<FilmProps> = async ({
	props,
	abortSignal,
}) => {
	const [response, audio] = await Promise.all(
		['narration.json', 'sound.json'].map((name) =>
			fetch(asset(name), {signal: abortSignal}),
		),
	);
	if (response.status !== 404 && !response.ok)
		throw new Error(`Không đọc được narration.json (${response.status}).`);
	const narration = response.ok
		? narrationSchema.parse(await response.json())
		: props.narration;
	if (audio.status !== 404 && !audio.ok)
		throw new Error(`Không đọc được sound.json (${audio.status}).`);
	const soundReady = audio.ok;
	if (soundReady) {
		const {files} = soundSchema.parse(await audio.json());
		const {music, air, effects} = buildAudio(narration?.scenes ?? draftScenes);
		for (const track of [music, air, effects]) {
			let end = 0;
			for (const clip of track) {
				if (clip.from < end || clip.duration <= 0)
					throw new Error(`Mốc âm chồng lấn hoặc rỗng: ${clip.name}.`);
				if (
					(files.find((file) => file.name === clip.file)?.frames ?? 0) <
					clip.duration
				)
					throw new Error(`Thiếu thời lượng nguồn cho ${clip.file}.`);
				end = clip.from + clip.duration;
			}
		}
	}
	return {
		props: {...props, narration, soundReady},
		durationInFrames: narration?.durationFrames ?? draftFrames,
		defaultOutName: 'Chet-o-tuong-lai.mp4',
	};
};

registerRoot(() => (
	<Composition
		id="ChetOTuongLai"
		width={1024}
		height={576}
		fps={fps}
		durationInFrames={draftFrames}
		component={Film}
		schema={filmSchema}
		calculateMetadata={load}
		defaultProps={{
			showCaptions: true,
			playNarration: true,
			playSound: true,
			narration: null,
			soundReady: false,
		}}
	/>
));
