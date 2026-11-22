import {useId, type FC, type ReactNode} from 'react';

export type InkStageProps = {
	children: ReactNode;
	ink: string;
	vignette: number;
};

export const InkStage: FC<InkStageProps> = ({children, ink, vignette}) => {
	const id = useId();
	return (
		<svg
			viewBox="0 0 1024 576"
			width="100%"
			height="100%"
			style={{position: 'absolute', inset: 0, overflow: 'hidden'}}
		>
			<defs>
				<radialGradient id={`${id}-edge`} cx="50%" cy="45%" r="65%">
					<stop offset="28%" stopColor={ink} stopOpacity={0} />
					<stop offset="73%" stopColor={ink} stopOpacity={vignette * 0.55} />
					<stop offset="100%" stopColor={ink} stopOpacity={vignette} />
				</radialGradient>
				<filter id={`${id}-stock`} x="0%" y="0%" width="100%" height="100%">
					<feTurbulence
						type="fractalNoise"
						baseFrequency="0.63"
						numOctaves={2}
						seed={38}
					/>
					<feColorMatrix type="saturate" values="0" />
				</filter>
			</defs>
			{children}
			<g pointerEvents="none">
				<rect width={1024} height={576} fill={`url(#${id}-edge)`} />
				<rect
					width={1024}
					height={576}
					filter={`url(#${id}-stock)`}
					opacity={0.16}
					style={{mixBlendMode: 'soft-light'}}
				/>
			</g>
		</svg>
	);
};
