import {useId, type FC} from 'react';
import {Sky} from '../Alex/Nature';
import {InkFigure} from '../lib/illustrated-story/InkFigure';
import {InkStage} from '../lib/illustrated-story/InkStage';
import {LanternGlow} from '../lib/illustrated-story/LanternGlow';
import {RolledBundle} from '../lib/illustrated-story/RolledBundle';
import {camera, cast, Place, useSceneClock} from './art';
import type {SceneProps} from './timeline';

const houses = [
	[697, 389, 0.68],
	[764, 368, 0.48],
	[841, 366, 0.48],
	[891, 349, 0.31],
	[959, 377, 0.58],
	[599, 355, 0.27],
	[666, 329, 0.26],
	[930, 401, 0.82],
] as const;
const roofStraw = Array.from(
	{length: 12},
	(_, i) =>
		`M${-73 + i * 11} ${-19 + (i % 4)}l${14 - (i % 5) * 2} -${29 + (i % 5) * 6}`,
).join('');

export const ThatchedHouse: FC<{
	x: number;
	y: number;
	scale: number;
	seconds: number;
	lamp: boolean;
}> = ({x, y, scale, seconds, lamp}) => {
	const id = useId();
	return (
		<g transform={`translate(${x} ${y}) scale(${scale})`}>
			<defs>
				<linearGradient id={id} x2="0" y2="1">
					<stop stopColor="#b0814f" />
					<stop offset="1" stopColor="#6b5041" />
				</linearGradient>
			</defs>
			<path
				d="M-85-2L-15-11L99-3L124 11L35 18L-82 11Z"
				fill="#443c32"
				opacity=".5"
			/>
			<path
				d="M-60-48L57-53L89-35V-2L-58 2Z"
				fill="#946c4e"
				stroke="#4a3c2c"
				strokeWidth={2}
			/>
			<path d="M57-53L89-35V-3L58 0Z" fill="#644d3d" />
			<path
				d="M-48-38v34m8-38v39m9-31v30m12-32v31m26-32v32m9-35v34m10-37v37m11-38v36m12-38v36"
				fill="none"
				stroke="#624a37"
				strokeWidth={1.3}
			/>
			<path
				d="M-79-24L-44-77Q17-91 52-74L97-44L91-32L56-44L-82-20Z"
				fill={`url(#${id})`}
				stroke="#493d2c"
				strokeWidth={3}
			/>
			<path
				d="M-44-73Q7-79 48-72M-72-27L53-48L87-38"
				fill="none"
				stroke="#cea371"
				strokeWidth={3}
			/>
			<path d={roofStraw} stroke="#c19965" fill="none" opacity={0.58} />
			<path d="M-21-33l25-4v35h-24Z" fill="#332d25" />
			<path
				d="M22-31l27-4v18l-27 2Z"
				fill={lamp ? '#6f4e32' : '#45382d'}
				stroke="#594332"
				strokeWidth={2}
			/>
			{lamp ? (
				<>
					<path
						d="M21-15L51-18L54-14L22-11Z"
						fill="#674735"
						stroke="#3f3529"
						strokeWidth={1.2}
					/>
					<LanternGlow
						x={34}
						y={-20}
						scale={0.48}
						seconds={seconds}
						intensity={0.79}
						seed={Math.round(x) + 11}
						variant="oil"
					/>
				</>
			) : null}
		</g>
	);
};

export const Valley: FC<{
	seconds: number;
	evening: boolean;
	village: boolean;
}> = ({seconds, evening, village}) => {
	const id = useId();
	return (
		<>
			<defs>
				<linearGradient id={`${id}-dust`} x2="0" y2="1">
					<stop stopColor={evening ? '#99754b' : '#96915d'} />
					<stop offset="1" stopColor={evening ? '#532f29' : '#4f513b'} />
				</linearGradient>
				<linearGradient id={`${id}-path`} x2="0" y2="1">
					<stop stopColor="#c69465" />
					<stop offset="1" stopColor="#824d3b" />
				</linearGradient>
				<radialGradient id={`${id}-haze`}>
					<stop stopColor="#efc295" stopOpacity=".63" />
					<stop offset="1" stopColor="#db9b76" stopOpacity="0" />
				</radialGradient>
			</defs>
			<rect
				x={-120}
				y={-140}
				width={1400}
				height={850}
				fill={evening ? '#d5a28d' : '#abc1b4'}
			/>
			<g transform="translate(-200 -100) scale(.74)">
				<Sky night={false} sunset={evening} />
			</g>
			<ellipse cx={711} cy={263} rx={358} ry={129} fill={`url(#${id}-haze)`} />
			<path
				d="M-140 375L-42 320L43 298L112 241L193 254L277 192L453 273L537 211L575 215L636 257L709 237L784 268L845 224L936 274L1122 271L1260 363L1263 580H-160Z"
				fill={evening ? '#a17470' : '#82978a'}
			/>
			<path
				d="M-120 392L-14 345L99 342L215 289L277 308L393 264L476 285L571 328L640 317L747 315L804 288L865 317L951 311L1152 354L1240 410V602H-130Z"
				fill={evening ? '#895f53' : '#687f71'}
			/>
			<path
				d="M-142 403Q212 285 418 352Q580 393 686 335Q855 309 1147 362L1240 593H-142Z"
				fill={`url(#${id}-dust)`}
			/>
			<path
				d="M-125 439Q64 361 290 383Q476 405 688 342L714 348Q471 439 268 417Q98 401-129 493Z"
				fill="#c49d62"
				opacity=".46"
			/>
			<path
				d="M-107 502Q194 396 432 435T691 393L747 367L774 375Q649 416 610 441Q493 510 351 471Q169 448-34 576H-111Z"
				fill={`url(#${id}-path)`}
			/>
			<path
				d="M-125 525Q173 409 391 450T696 397L748 374M-49 568Q161 436 375 463Q565 500 687 412"
				fill="none"
				stroke="#e2b487"
				strokeWidth={3}
				opacity={0.36}
			/>
			<path
				d="M-170 575L103 504Q20 542 47 578ZM645 522Q769 455 879 449L1144 475L1230 590H619Z"
				fill={evening ? '#553b2d' : '#505642'}
				opacity={0.67}
			/>
			{village
				? houses.map(([x, y, s], i) => (
						<g key={x}>
							<ThatchedHouse
								x={x}
								y={y}
								scale={s}
								seconds={seconds + i * 0.5}
								lamp={evening && i % 2 === 0}
							/>
							{i === 0 || i === 2 || i === 7 ? (
								<>
									<path
										d={`M${x + 17 * s} ${y - 61 * s}q-24-29 2-57t-8-64`}
										transform={`translate(${Math.sin(seconds * 0.42 + i) * 5} 0)`}
										fill="none"
										stroke="#e3be9e"
										strokeWidth={11 * s}
										strokeOpacity=".31"
										strokeLinecap="round"
									/>
									<path
										d={`M${x + 15 * s} ${y - 79 * s}q-15-30 1-42t-15-64`}
										transform={`translate(${Math.cos(seconds * 0.46 + i) * 10} 0)`}
										fill="none"
										stroke="#e1c3a4"
										strokeWidth={21 * s}
										strokeOpacity=".18"
										strokeLinecap="round"
									/>
								</>
							) : null}
						</g>
					))
				: null}
			{Array.from({length: 39}, (_, i) => {
				const x = -158 + ((i * 109) % 1330),
					y = 396 + ((i * 71) % 196);
				return (
					<path
						key={i}
						transform={`translate(${x} ${y}) scale(${0.33 + (y - 370) / 150})`}
						d="M-13 0q5-12 1-20q7 3 7 14q-1-19 6-24q-3 12 0 24q8-18 15-18Q7-18 4 0Z"
						fill={['#4b4f35', '#665039', '#9c794d'][i % 3]}
						opacity={0.48}
					/>
				);
			})}
		</>
	);
};

export const KienMy: FC<SceneProps> = ({scene}) => {
	const {t, p, at} = useSceneClock(scene);
	const road = scene.id === 'returnRoad';
	const advance = t * (road ? 8.4 : 4.3);
	const first = (road ? 245 : 482) + advance;
	const second = first + (road ? 175 : 46);
	const near = road && t > at(1) - 0.28;
	const frame = road
		? near
			? camera(522 + advance * 0.65, 325, 1.12 + p * 0.08, 534, 300)
			: camera(480, 280, 1.02 + p * 0.13, 471, 273)
		: camera(725, 313, 1.12 + p * 0.27, 577, 279);
	const unit = road ? 1 : 0.27;
	const y = road ? 419 : 429 - p * 6;
	const gripY = y + (-110 + Math.sin((advance * 0.064) / unit) * 2) * unit;
	const nhacScale = 0.62 * unit;
	const luScale = 0.57 * unit;
	const thomScale = 0.67 * unit;
	const endA = first + 54 * nhacScale * cast.nhac.build;
	const endB = second - 40 * luScale * cast.lu.build;
	const mid = (endA + endB) / 2;
	return (
		<>
			<InkStage ink="#392c25" vignette={0.62}>
				<g transform={frame}>
					<Valley seconds={t} evening village />
					{road ? (
						<path
							d="M-245 460Q74 409 284 414Q453 413 553 410Q673 394 735 389Q674 430 554 448Q381 476 222 460Q53 472-251 533Z"
							fill="#9b6045"
							stroke="#905b41"
							strokeWidth={2}
						/>
					) : null}
					<path
						d={`M${endA - 14 * unit} ${gripY - unit}Q${mid} ${gripY + 5 * unit} ${endB + 13 * unit} ${gripY - unit}`}
						stroke="#4b3629"
						fill="none"
						strokeWidth={7.5 * unit}
						strokeLinecap="round"
					/>
					<path
						d={`M${endA - 13 * unit} ${gripY - 3 * unit}Q${mid} ${gripY + 2 * unit} ${endB + 12 * unit} ${gripY - 3 * unit}`}
						stroke="#b68a56"
						fill="none"
						strokeWidth={2.5 * unit}
						strokeLinecap="round"
					/>
					<path
						d={`M${mid - 22 * unit} ${gripY + 1 * unit}l${4 * unit} ${38 * unit}m${34 * unit} ${-38 * unit}l${-5 * unit} ${38 * unit}`}
						fill="none"
						stroke="#574535"
						strokeWidth={3.3 * unit}
					/>
					<RolledBundle
						x={mid}
						y={gripY + 44 * unit}
						scale={0.58 * unit}
						angle={0}
						material="#b88148"
						wrap="#594434"
						pattern="#463428"
					/>
					<InkFigure
						x={first}
						y={y}
						scale={nhacScale}
						facing={1}
						seconds={t}
						look={cast.nhac}
						pose={{
							kind: 'stride',
							distance: advance / (nhacScale * cast.nhac.build),
							step: 39,
							grade: 0,
							run: false,
						}}
						mood="strained"
						hands={[
							[-43, -81],
							[54, (gripY - y) / nhacScale],
						]}
						silhouette={road ? null : '#50382a'}
					/>
					<InkFigure
						x={second}
						y={y}
						scale={luScale}
						facing={1}
						seconds={t + 0.4}
						look={cast.lu}
						pose={{
							kind: 'stride',
							distance: 16 + advance / (luScale * cast.lu.build),
							step: 40,
							grade: 0,
							run: false,
						}}
						mood="strained"
						hands={[
							[-40, (gripY - y) / luScale],
							[49, -78],
						]}
						silhouette={road ? null : '#50382a'}
					/>
					<InkFigure
						x={second + (road ? 140 : 34)}
						y={y - 6 * unit}
						scale={thomScale}
						facing={1}
						seconds={t}
						look={cast.thom}
						pose={{
							kind: 'stride',
							distance: 24 + advance / (thomScale * cast.thom.build),
							step: 41,
							grade: 0,
							run: false,
						}}
						mood="calm"
						hands={[
							[-8, -126],
							[53, -81],
						]}
						silhouette={road ? null : '#332d27'}
					/>
					<path
						d="M-110-26Q-14 27 101 67L154 54Q119 99 78 97Q118 113 207 101Q150 145 62 133L65 258L40 352L30 566L-111 673ZM1040 589L1019 487L968 445L1028 450L1009 392L1078 466L1128 420L1170 581Z"
						fill="#3c382c"
						opacity={0.93}
					/>
				</g>
			</InkStage>
			{road ? null : (
				<Place
					name="Ấp Kiên Mỹ"
					heading="DƯỚI CHÂN TÂY SƠN"
					subheading="Ấp Kiên Mỹ"
				/>
			)}
		</>
	);
};
