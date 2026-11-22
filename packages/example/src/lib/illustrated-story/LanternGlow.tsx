import {noise2D} from '@remotion/noise';
import {useId, type FC} from 'react';

export type LanternGlowProps = {
	/** Anchor at the wick, in the parent SVG's coordinates. */
	x: number;
	y: number;
	scale: number;
	seconds: number;
	intensity: number;
	seed: number;
	variant: 'torch' | 'oil';
};

export const LanternGlow: FC<LanternGlowProps> = ({
	x,
	y,
	scale,
	seconds,
	intensity,
	seed,
	variant,
}) => {
	const halo = useId();
	const oil = variant === 'oil';
	const light = Math.max(0, Math.min(1, intensity));
	const flutter = noise2D(seed, 0, seconds * 6);
	const lean = noise2D(seed, 3, seconds * 3) * (oil ? 4 : 10);
	const height = (oil ? 17 : 35) * (0.35 + 0.65 * light) * (1 + 0.15 * flutter);
	return (
		<g transform={`translate(${x} ${y}) scale(${scale})`}>
			<defs>
				<radialGradient id={halo}>
					<stop stopColor="#ffe7ad" stopOpacity=".76" />
					<stop offset=".25" stopColor="#e69c55" stopOpacity=".44" />
					<stop offset=".69" stopColor="#c45d32" stopOpacity=".13" />
					<stop offset="1" stopColor="#9d4425" stopOpacity="0" />
				</radialGradient>
			</defs>
			<ellipse
				cy={-height * 0.35}
				rx={oil ? 86 : 126}
				ry={oil ? 76 : 109}
				fill={`url(#${halo})`}
				opacity={light * (0.65 + 0.12 * flutter)}
				style={{mixBlendMode: 'screen'}}
			/>
			{oil ? (
				<>
					<path
						d="M-22 3Q-1 1 22 3L15 8Q0 12-15 8Z"
						fill="#5f3d24"
						stroke="#271d19"
						strokeWidth={1.5}
					/>
					<path d="M-21 3Q0-2 21 3Q6 8-21 3Z" fill="#a67343" />
					<path
						d="M-10 4Q2 0 2-4"
						stroke="#413128"
						strokeWidth={2}
						fill="none"
					/>
				</>
			) : (
				<>
					<path
						d="M-9 2L9-2L5 67L0 75L-4 58Z"
						fill="#4b362d"
						stroke="#201d1a"
						strokeWidth={2}
					/>
					<path
						d="M-4 10L0 61M-7-2L-10 10L8 11L10-2Z"
						stroke="#957044"
						strokeWidth={2}
						fill="none"
					/>
					<path d="M-9 0l17 5m-18 1 16 4" stroke="#b99062" strokeWidth={1.3} />
				</>
			)}
			<g opacity={light}>
				<path
					d={`M-7 2Q-14 ${-height * 0.28} ${lean - 3} ${-height * 0.63}Q${lean + 3} ${-height * 0.82} ${lean} ${-height}Q${lean + 18} ${-height * 0.64} 9 -4Q7 7 -7 2Z`}
					fill="#e8904c"
				/>
				<path
					d={`M-4 1Q-7 -4 ${lean * 0.57 - 1} ${-height * 0.59}Q${lean * 0.5 + 10} -5 5 1Z`}
					fill="#ffde9b"
				/>
				<path
					d={`M-1 0L${lean * 0.4 + 1} ${-height * 0.36}L3 1Z`}
					fill="#fff0bc"
				/>
			</g>
		</g>
	);
};
