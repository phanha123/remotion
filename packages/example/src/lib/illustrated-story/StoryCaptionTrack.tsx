import type {Caption} from '@remotion/captions';
import type {FC} from 'react';
import {Interactive, useCurrentFrame, useVideoConfig} from 'remotion';
import {StorySubtitle} from './StorySubtitle';

export type StoryCaptionTrackProps = {captions: Caption[]};

const CaptionLine: FC<StoryCaptionTrackProps> = ({captions}) => {
	const frame = useCurrentFrame();
	const {fps} = useVideoConfig();
	const ms = (frame * 1000) / fps;
	const line = captions.find(({startMs, endMs}) => startMs <= ms && ms < endMs);
	return <StorySubtitle text={line?.text ?? ''} align="center" />;
};

export const StoryCaptionTrack = Interactive.create({
	Component: CaptionLine,
	layout: 'absolute-fill',
	schema: Interactive.captionsSchema,
});
