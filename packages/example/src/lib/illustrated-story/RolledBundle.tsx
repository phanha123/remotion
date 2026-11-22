import type {FC} from 'react';

export type RolledBundleProps = {
	x: number;
	y: number;
	scale: number;
	angle: number;
	material: string;
	wrap: string;
	pattern: string | null;
};

export const RolledBundle: FC<RolledBundleProps> = ({
	x,
	y,
	scale,
	angle,
	material,
	wrap,
	pattern,
}) => (
	<g
		transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}
		strokeLinejoin="round"
	>
		<path
			d="M-61-19Q-13-25 60-19Q79-16 79 2Q79 22 57 22L-65 20Q-81 15-81 1Q-79-15-61-19Z"
			fill={material}
			stroke="#292219"
			strokeWidth={3}
		/>
		{pattern ? (
			<path
				d="M-52-19q10 18-4 31l8 8h8l-6-12q16-14 2-28ZM-6-22q15 15 5 30l-4 13h10l5-16Q18-12 4-22ZM33-22q16 12 5 25l-2 17h9l2-14q13-12 2-27Z"
				fill={pattern}
			/>
		) : null}
		<ellipse
			cx={61}
			cy={1}
			rx={18}
			ry={20}
			fill={material}
			stroke="#292219"
			strokeWidth={2.5}
		/>
		<path
			d="M64 14Q79 5 66-8Q53-16 50-2Q48 8 61 8Q69 3 62-1"
			stroke="#35271d"
			strokeWidth={2.4}
			fill="none"
		/>
		<path
			d="M-32-20Q-43 2-33 22M26-21Q16 0 25 22"
			fill="none"
			stroke={wrap}
			strokeWidth={5}
		/>
	</g>
);
