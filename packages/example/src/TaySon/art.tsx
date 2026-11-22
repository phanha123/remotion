import type {FC} from 'react';
import {Interactive, useCurrentFrame} from 'remotion';
import type {FigureLook} from '../lib/illustrated-story/InkFigure';
import {fps} from './story';
import {cueFrame, type Scene} from './timeline';

export const ivory = '#f0dfb5';
export const copper = '#cb9b5d';
export const serif = 'Cambria, Georgia, serif';
export const sans = '"Segoe UI", Arial, sans-serif';
export const corePalette = ['#63d6ca', '#71b8b1', '#ecfff1'] as const;

export const cast = {
	phong: {
		coat: '#becaca',
		trim: '#658582',
		skin: '#dab296',
		shade: '#827671',
		hair: 'swept',
		garment: 'lab',
		build: 1,
		mark: 'none',
	},
	aide: {
		coat: '#c6cfca',
		trim: '#58717b',
		skin: '#d2ac90',
		shade: '#8c766f',
		hair: 'hood',
		garment: 'lab',
		build: 0.9,
		mark: 'none',
	},
	thom: {
		coat: '#7f875b',
		trim: '#beab78',
		skin: '#c69460',
		shade: '#785541',
		hair: 'knot',
		garment: 'tunic',
		build: 1.06,
		mark: 'cloth',
	},
	nhac: {
		coat: '#9f6d42',
		trim: '#d1a96a',
		skin: '#cf9a68',
		shade: '#895b43',
		hair: 'knot',
		garment: 'robe',
		build: 1.29,
		mark: 'beard',
	},
	lu: {
		coat: '#6f523b',
		trim: '#ad8461',
		skin: '#d6ab79',
		shade: '#74604a',
		hair: 'shaved',
		garment: 'robe',
		build: 0.79,
		mark: 'none',
	},
	father: {
		coat: '#73624e',
		trim: '#b69b6a',
		skin: '#c79968',
		shade: '#715544',
		hair: 'swept',
		garment: 'robe',
		build: 0.91,
		mark: 'beard',
	},
} satisfies Record<string, FigureLook>;

export const range = (t: number, from: number, to: number) =>
	Math.max(0, Math.min(1, (t - from) / Math.max(0.001, to - from)));
export const smooth = (p: number) => p * p * (3 - 2 * p);
export const ease = (t: number, from: number, to: number) =>
	smooth(range(t, from, to));
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;
export const camera = (
	sourceX: number,
	sourceY: number,
	zoom: number,
	destX = 512,
	destY = 288,
) =>
	`translate(${destX} ${destY}) scale(${zoom}) translate(${-sourceX} ${-sourceY})`;

export const useSceneClock = (scene: Scene) => {
	const t = useCurrentFrame() / fps;
	const len = scene.durationFrames / fps;
	return {
		t,
		len,
		p: range(t, 0, len),
		at: (i: number) => cueFrame(scene, i) / fps,
	};
};

const PlaceInner: FC<{heading: string; subheading: string}> = ({
	heading,
	subheading,
}) => (
	<div
		style={{
			position: 'absolute',
			left: 56,
			top: 34,
			color: ivory,
			padding: '8px 13px 9px',
			borderTop: `1px solid ${copper}a0`,
			borderLeft: `1px solid ${copper}90`,
			background:
				'linear-gradient(100deg, #101a14e8, #131c18a8 74%, #151c1605)',
			minWidth: 190,
			textShadow: '0 1px 6px #0e1612',
		}}
	>
		<div
			style={{
				font: `650 10px/1.5 ${sans}`,
				letterSpacing: '0.22em',
				color: '#e2ba7e',
			}}
		>
			{heading}
		</div>
		<div style={{font: `600 22px/1.2 ${serif}`, marginTop: 2}}>
			{subheading}
		</div>
	</div>
);

export const Place = Interactive.create({
	Component: PlaceInner,
	layout: 'absolute-fill',
	schema: {
		heading: {type: 'string', default: '', description: 'Nhãn địa điểm'},
		subheading: {
			type: 'string',
			default: '',
			description: 'Địa danh hoặc thời điểm',
		},
	},
});
