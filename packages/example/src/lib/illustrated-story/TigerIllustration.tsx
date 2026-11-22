import {useContext, useId, type FC} from 'react';
import {CastMotion} from './CastMotion';

export type TigerIllustrationProps = {
	x: number;
	y: number;
	scale: number;
	facing: 'left' | 'right';
	seconds: number;
	pose: 'portrait' | 'crouch' | 'spring' | 'still';
	light: number;
	iris: string | null;
	silhouette: string | null;
};

const Mask: FC<{light: number; seconds: number; iris: string | null}> = ({
	light,
	seconds,
	iris,
}) => {
	const blink = (seconds + 0.24) % 7.5 > 7.37;
	return (
		<g stroke="#191812" strokeLinejoin="round" strokeLinecap="round">
			{[-1, 1].map((side) => (
				<g key={side} transform={`scale(${side} 1)`}>
					<path
						d="M72-67Q92-108 118-88Q138-68 98-39Z"
						fill="#272019"
						strokeWidth={5}
					/>
					<path
						d="M87-64Q103-91 115-78Q122-63 100-54Z"
						fill="#b17b51"
						strokeWidth={3}
					/>
					<path
						d="M95-70q11-12 18-5"
						fill="none"
						stroke="#d5bf91"
						strokeWidth={2.4}
					/>
				</g>
			))}
			<path
				d="M-113-40Q-94-91-42-88Q0-106 47-89Q101-92 116-39L131 3L111 52L82 75L63 75Q37 104 0 101Q-41 102-64 74L-86 79L-113 53L-132 11Z"
				fill="#aa713e"
				strokeWidth={5.3}
			/>
			<path
				d="M-120-31Q-59-39-48-90L1-96L49-85Q65-53 106-56L119-25L95-13L104 12Q74 45 33 24L0-4L-23 27Q-70 37-116 17Z"
				fill="#da9b53"
				stroke="none"
				opacity={0.48 + light * 0.38}
			/>
			<path
				d="M-125 20L-86 32L-63 16L-71 48L-42 45L-61 79L-85 76L-111 57Z M126 20L86 32L63 16L71 48L42 45L61 79L85 76L111 57Z"
				fill="#ddc692"
				stroke="none"
			/>
			{[-1, 1].map((side) => (
				<g key={side} transform={`scale(${side} 1)`}>
					<path
						d="M8-94L41-89Q38-72 20-60L14-44L13-68ZM48-87L66-85Q61-61 36-52L25-39L30-63ZM75-79L96-69L81-61L63-52L53-38L51-55ZM113-42Q94-46 78-34L72-21L96-29L120-25ZM124-17Q101-12 88 0L120-5L130 1ZM132 8L119 31L94 42L103 26L82 23L114 10ZM118 38L110 54L90 62L89 76L71 76L83 58Z"
						fill="#2b231a"
						stroke="none"
					/>
					<path
						d="M20-25Q45-42 83-22Q58-4 35-12Z"
						fill="#e2c896"
						strokeWidth={2.3}
					/>
					<path
						d="M23-22Q54-38 78-24L62-16Q41-14 24-20Z"
						fill="#1a1b11"
						strokeWidth={1.8}
					/>
					{blink ? null : (
						<>
							<path
								d="M30-23Q54-33 72-24Q52-12 34-18Z"
								fill={iris ?? '#b4b97a'}
								stroke="none"
							/>
							<ellipse
								cx={51}
								cy={-23.5}
								rx={3.2}
								ry={5.95}
								fill="#151912"
								stroke="none"
							/>
							<circle
								cx={47.5}
								cy={-25}
								r={1.85}
								fill="#fff4cb"
								stroke="none"
							/>
						</>
					)}
					<path
						d="M-2 28Q20 17 42 25Q65 31 63 51Q56 72 17 64L0 56Z"
						fill="#e3c999"
						strokeWidth={2.6}
					/>
					<path
						d="M28 38l.2 .4m12-1l.2 .4m-3 8l.2 .4m13 3l.2 .4m-22 3l.2 .4"
						fill="none"
						strokeWidth={2.8}
						opacity={0.55}
					/>
					<path
						d="M38 41q38-11 84 1M43 47q46-3 87 14M44 53q40 5 75 21"
						fill="none"
						stroke="#ead7ad"
						strokeWidth={1.25}
						opacity={0.7}
					/>
				</g>
			))}
			<path
				d="M-19 60Q0 70 24 60L15 76Q-7 82-22 73Z"
				fill="#32291d"
				strokeWidth={2.1}
			/>
			<path
				d="M-21 26Q-17 17 0 24Q19 17 25 26L7 43Q1 46-5 42Z"
				fill="#67473e"
				strokeWidth={2.8}
			/>
			<path d="M1 43v13M-8 16l-2-15M9 16l4-19" fill="none" strokeWidth={2.3} />
		</g>
	);
};

export const TigerIllustration: FC<TigerIllustrationProps> = ({
	x,
	y,
	scale,
	facing,
	seconds,
	pose,
	light,
	iris,
	silhouette,
}) => {
	const id = useId();
	const grounded = useContext(CastMotion) === 'grounded';
	const still = pose === 'still';
	const airborne = pose === 'spring';
	const body = silhouette ?? '#af733c';
	const line = silhouette ?? '#221c14';
	const spill = silhouette ?? '#d9aa69';
	const r =
		still || (grounded && pose === 'crouch') ? 0 : Math.sin(seconds * 3) * 1.4;
	const breath =
		grounded && pose === 'crouch' ? Math.sin(seconds * 2.7) * 2.4 : 0;
	const trunk = still
		? 'M-142-25Q-107-75-46-69Q-1-61 40-61Q114-72 144-44Q160-20 133-14Q55 1-13-2L-84-9Z'
		: `M-148-55Q-133 ${-116 - breath} -70 ${-109 - breath}Q-22 ${-108 - breath} 42-97Q112-116 145-83Q170-50 139-34Q111-19 58-35Q18-28-36-38Q-94-17-148-55Z`;
	return (
		<g
			transform={`translate(${x} ${y}) scale(${facing === 'left' ? scale : -scale} ${scale})`}
		>
			{pose === 'portrait' ? (
				<g transform={`translate(0 ${r})`}>
					<path d="M-139 167Q-119 50-98-25H98Q137 48 151 167Z" fill="#583b25" />
					<path
						d="M-116 149L-82 66L-56 72L-15 116L-63 96L-90 153M104 147L74 60L47 71L23 99L68 91L83 139Z"
						fill="#251f15"
					/>
					<Mask light={light} seconds={seconds} iris={iris} />
				</g>
			) : (
				<g strokeLinejoin="round" strokeLinecap="round">
					{airborne ? null : (
						<ellipse
							cx={-3}
							cy={0}
							rx={183}
							ry={16}
							fill="#14170e"
							opacity={0.52}
						/>
					)}
					<g transform={`translate(0 ${r})`}>
						<defs>
							<clipPath id={id}>
								<path d={trunk} />
							</clipPath>
						</defs>
						<path
							d={
								still
									? 'M128-34Q188-2 225-19Q248-31 266-13'
									: `M124-70Q174-63 201-93Q233-136 263 ${-107 + r * 9}`
							}
							fill="none"
							stroke={line}
							strokeWidth={16}
						/>
						<path
							d={
								still
									? 'M129-34Q188-2 225-19Q248-31 266-13'
									: `M124-70Q174-63 201-93Q233-136 263 ${-107 + r * 9}`
							}
							fill="none"
							stroke={body}
							strokeWidth={9.2}
							strokeDasharray="12 7"
						/>
						{grounded && !still ? (
							<path
								d={
									airborne
										? 'M-76-80Q-106-88-127-63L-146-39L-194-43Q-207-39-203-33L-172-22L-138-23L-112-44-64-54Z'
										: 'M-58-81Q-99-86-104-49L-104-20L-117-13Q-121-7-114-4L-84-5L-76-17L-82-47-49-66Z'
								}
								fill={silhouette ?? '#795336'}
								stroke={line}
								strokeWidth={4}
							/>
						) : null}
						<path
							d={
								still
									? 'M68-36Q100-25 106-12L130-7L132 0H91Q67-7 49-25Z'
									: airborne
										? 'M89-83Q122-89 146-68L171-54L206-54L211-43L165-38L110-51Z'
										: 'M94-85Q132-88 136-58L120-23L130-3L115 5H89L83-5L97-34L72-49Z'
							}
							fill={silhouette ?? '#8c5734'}
							stroke={line}
							strokeWidth={4}
						/>
						<path
							d={
								still
									? 'M-75-39Q-72-23-102-16L-140-5L-178-9Q-183-17-165-18L-108-47Z'
									: airborne
										? 'M-72-80Q-110-86-126-65L-151-48L-214-46L-224-31L-183-25L-117-37L-65-53Z'
										: 'M-75-83Q-107-90-116-57L-114-17L-133-8L-133 4L-99 7L-87-2L-90-31L-57-64Z'
							}
							fill={body}
							stroke={line}
							strokeWidth={4}
						/>
						<path d={trunk} fill={body} stroke={line} strokeWidth={4.6} />
						<g clipPath={`url(#${id})`}>
							<path
								d="M-158-102Q-97-88-63-95Q-8-84 52-94L145-101L150-65Q99-88 36-74Q-41-71-77-71L-144-46Z"
								fill={spill}
								opacity={0.42 + light * 0.52}
							/>
							<path
								d="M-145-22l62-20q51 13 123-1t109-1l-13 46h-273Z"
								fill={silhouette ?? '#c0a480'}
								opacity={0.65}
							/>
							{[-125, -92, -57, -23, 10, 42, 74, 105, 132].map((cx, i) => (
								<path
									key={cx}
									d={`M${cx - 12}-118q${16 + (i % 3) * 5} 35 ${9 - (i % 3) * 7} 54l${-8 + (i % 3) * 9} ${13 + (i % 4) * 4}l${i % 2 === 0 ? 1 : -6}-27q-3-13-15-40Z`}
									transform={still ? 'translate(0 37)' : undefined}
									fill={line}
								/>
							))}
						</g>
						{grounded && !still ? (
							<>
								<path
									d={
										airborne
											? 'M92-78Q128-81 142-52L167-39L201-31Q214-24 205-19L165-20L130-31Q97-41 80-58Z'
											: 'M100-79Q138-83 151-59Q157-47 139-28L137-13L151-7Q157-1 150 4L120 7Q106 3 107-9L111-40Q90-48 100-79Z'
									}
									fill={body}
									stroke={line}
									strokeWidth={4}
								/>
								<path
									d={
										airborne
											? 'M121-51l13 0 7 16-10-4Zm25 5 12 6-2 11-10-5Z'
											: 'M143-50l-10-8-11 8 15 9Zm-7 14-16-5-4 6 14 8Z'
									}
									fill={line}
								/>
							</>
						) : null}
						<path
							d={
								still
									? 'M-99-33Q-110-21-130-18L-162-13l-12 9q20 10 46 4l53-7Z'
									: airborne
										? 'M-95-83Q-126-84-150-48L-203-29Q-218-28-221-17l11 8 48-5 46-18 41-35Z'
										: 'M-96-84Q-129-76-134-53l-4 34-16 8q-6 7 0 13l35 4 14-7-1-34 32-28Z'
							}
							fill={spill}
							stroke={line}
							strokeWidth={4}
						/>
						<path
							d={
								still
									? 'M-103-22l-9 7 17 5 9-10Z'
									: airborne
										? 'M-160-45l13 17 10-6-11-17Z M-130-63l14 22 10-9-16-21Z'
										: 'M-134-52l27 6 11-10-32-6Z M-137-34l32 7-3 10-30-7Z'
							}
							fill={line}
						/>
						<g
							transform={`translate(-133 ${still ? -13 : airborne ? -55 : -58})`}
						>
							<path
								d="M-60-10L-42-23Q-45-43-24-50Q-8-48-7-32Q14-45 34-24L37-3L42 14L23 29L-9 31L-30 21L-55 18L-65 6Z"
								fill={body}
								stroke={line}
								strokeWidth={4.5}
							/>
							<path
								d="M-62 6q26-9 46 4l29-7 14 21Q4 41-31 22L-54 18Z"
								fill={silhouette ?? '#d9bf8e'}
							/>
							<path d="M-32-27q-7-14 7-16q13 1 10 13Z" fill={line} />
							<path
								d="M6-36l12-1-4 12-13 10-2 13-9-5 2-17ZM24-31l11 8-4 13-14 9 3-14ZM39-4L42 7L22 21L15 18L27 3ZM-44-19l17-6-4 9-16 4Z"
								fill={line}
							/>
							<path d="M-58-13L-48-8L-57 1L-66 3L-67-5Z" fill={line} />
							{silhouette ? null : (
								<path
									d={still ? 'M-36-9q7-1 14 1' : 'M-38-12q12-8 20-3q-7 9-16 7Z'}
									fill={iris ?? '#b2af72'}
									stroke={line}
									strokeWidth={2.5}
								/>
							)}
							<path
								d="M-53 13q12 1 23-2M-44 5l-25-2m31 7l-34 3"
								stroke={line}
								strokeWidth={1.1}
								fill="none"
							/>
						</g>
					</g>
				</g>
			)}
		</g>
	);
};
