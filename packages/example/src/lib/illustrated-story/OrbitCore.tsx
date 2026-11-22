import {useId, type FC} from 'react';

export type OrbitCoreProps = {
	x: number;
	y: number;
	radius: number;
	seconds: number;
	energy: number;
	palette: readonly [halo: string, body: string, light: string];
};

export const OrbitCore: FC<OrbitCoreProps> = ({
	x,
	y,
	radius,
	seconds,
	energy,
	palette: [halo, body, light],
}) => {
	const id = useId();
	const pulse =
		1 + (0.024 + energy * 0.017) * Math.sin(seconds * (4 + energy * 3));
	return (
		<g transform={`translate(${x} ${y}) scale(${radius / 100})`}>
			<defs>
				<radialGradient id={`${id}-halo`}>
					<stop stopColor={light} stopOpacity={0.7} />
					<stop
						offset="42%"
						stopColor={halo}
						stopOpacity={0.34 + energy * 0.25}
					/>
					<stop offset="100%" stopColor={halo} stopOpacity={0} />
				</radialGradient>
				<clipPath id={`${id}-bound`}>
					<circle r={100} />
				</clipPath>
			</defs>
			<circle r={234 + energy * 80} fill={`url(#${id}-halo)`} />
			<g fill="none" stroke={halo}>
				<circle
					r={132}
					strokeWidth={0.65}
					strokeDasharray="2 4"
					opacity={0.75}
				/>
				<circle
					r={155}
					strokeWidth={0.7}
					strokeDasharray="26 7 3 7"
					opacity={0.52}
				/>
				<ellipse
					rx={187}
					ry={35}
					transform={`rotate(${seconds * 12 - 12})`}
					opacity={0.55}
				/>
				<ellipse
					rx={187}
					ry={49}
					transform={`rotate(${seconds * -8 + 39})`}
					opacity={0.45}
				/>
			</g>
			<g transform={`scale(${pulse})`}>
				<circle r={100} fill={body} stroke={light} strokeWidth={2.8} />
				<g clipPath={`url(#${id}-bound)`}>
					<circle
						cx={27}
						cy={-32}
						r={90}
						fill={light}
						opacity={0.45 + energy * 0.35}
					/>
					<g transform={`rotate(${seconds * 6})`} fill="none" stroke={light}>
						{Array.from({length: 13}, (_, i) => (
							<path
								key={i}
								d={`M-150 ${i * 15 - 102}q77 ${-59 + (i % 4) * 15} 147 5t137-14`}
								strokeWidth={i % 4 === 0 ? 2.1 : 0.75}
								opacity={0.22 + 0.2 * Math.sin(seconds * 3 + i)}
							/>
						))}
					</g>
				</g>
			</g>
			<path
				d="M-164 0h20M144 0h20M0-164v20M0 144v20"
				fill="none"
				stroke={light}
				strokeWidth={1.25}
				opacity={0.54}
			/>
		</g>
	);
};
