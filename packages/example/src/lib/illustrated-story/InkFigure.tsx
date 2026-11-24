import {useContext, type FC} from 'react';
import {getLimbJoint, Limb, type Point} from '../../Alex/Limb';
import {CastMotion} from './CastMotion';

export type FigureLook = {
	coat: string;
	trim: string;
	skin: string;
	shade: string;
	hair: 'swept' | 'knot' | 'shaved' | 'hood';
	garment: 'lab' | 'tunic' | 'robe';
	build: number;
	mark: 'none' | 'cloth' | 'beard';
};

export type InkFigureProps = {
	x: number;
	y: number;
	scale: number;
	facing: 1 | -1;
	seconds: number;
	look: FigureLook;
	pose:
		| 'stand'
		| 'crouch'
		| 'walk'
		| 'open'
		| 'typing'
		| {kind: 'crouch'; depth: number}
		| {
				kind: 'stride';
				distance: number;
				step: number;
				grade: number;
				run: boolean;
		  };
	mood: 'calm' | 'alarm' | 'grin' | 'strained';
	hands: readonly [Point, Point] | null;
	silhouette: string | null;
	/**
	 * Acting layer for talking and reacting. Optional on purpose: the Tây Sơn
	 * chapters already call InkFigure without it, and leaving it out renders
	 * exactly as before. New scenes pass a full object (or null).
	 */
	acting?: FigureActing | null;
};

export type FigureActing = {
	/** Jaw open 0…1 while speaking (motion.ts `talk`); ≤ 0.04 shows the mood mouth. */
	mouth: number;
	/** Extra head tilt in degrees, + towards the facing side. */
	headTilt: number;
	/** Upper-body lean in degrees around the hips. */
	lean: number;
	/** Pupil shift −1…1 (look back … look ahead). */
	gaze: number;
	/** Idle breathing amplitude; 1 is the default. */
	breath: number;
	/** Force eyes closed/open; null keeps the built-in blink. */
	blink: boolean | null;
};

/** Starting point for `acting`: identical to a figure without acting. */
export const neutralActing: FigureActing = {
	mouth: 0,
	headTilt: 0,
	lean: 0,
	gaze: 0,
	breath: 1,
	blink: null,
};

export const InkFigure: FC<InkFigureProps> = ({
	x,
	y,
	scale,
	facing,
	seconds,
	look,
	pose,
	mood,
	hands,
	silhouette,
	acting,
}) => {
	const line = silhouette ?? '#241d17';
	const coat = silhouette ?? look.coat;
	const trim = silhouette ?? look.trim;
	const skin = silhouette ?? look.skin;
	const shade = silhouette ?? look.shade;
	const grounded = useContext(CastMotion) === 'grounded';
	const typing = pose === 'typing';
	const stride =
		typeof pose === 'object' && pose.kind === 'stride' ? pose : null;
	const step = stride ? Math.max(1, stride.step) : 1;
	const cycle = stride ? stride.distance / (2 * step) : 0;
	const moving = stride !== null || pose === 'walk';
	const tread = moving
		? Math.sin(stride ? cycle * 2 * Math.PI : seconds * 6.4)
		: 0;
	const depth =
		typeof pose === 'object' && pose.kind === 'crouch'
			? Math.max(0, Math.min(1, pose.depth))
			: pose === 'crouch'
				? 1
				: 0;
	const crouch = depth * (grounded ? 47 : 65);
	const idle = Math.sin(seconds * 1.8) * 1.8;
	const rise = moving
		? -Math.abs(tread) * (stride?.run ? 7 : 4)
		: acting
			? idle * acting.breath
			: idle;
	const bob = crouch + rise;
	const footAt = (i: 0 | 1): Point => {
		const base = i === 0 ? -22 : 25;
		if (!stride) {
			const side = i === 0 ? 1 : -1;
			return [
				base + side * tread * (grounded ? 25 : 35),
				-Math.max(0, side * Math.cos(seconds * 6.4)) * Math.abs(tread) * 12,
			];
		}
		const phase = (((cycle + i * 0.5) % 1) + 1) % 1;
		const stance = stride.run ? 0.46 : 0.57;
		const swing = Math.max(0, (phase - stance) / (1 - stance));
		// During stance the foot moves opposite to the root, so it stays planted.
		const offset =
			phase < stance
				? step * (stance - 2 * phase)
				: step * stance * (2 * swing ** 2 * (3 - 2 * swing) - 1);
		return [
			base + offset,
			offset * stride.grade -
				Math.sin(swing * Math.PI) * (stride.run ? 26 : 11),
		];
	};
	const ends =
		hands ??
		(typing
			? [
					[61, -161.5],
					[106, -173],
				]
			: pose === 'open'
				? [
						[-144, -177],
						[144, -184],
					]
				: grounded
					? [
							[-44 - tread * 22, -76 + crouch * 0.57],
							[48 + tread * 26, -78 + crouch * 0.47],
						]
					: [
							[-55 - tread * 17, -80 + crouch],
							[59 + tread * 24, -83 + crouch],
						]);
	const blink =
		acting && acting.blink !== null
			? acting.blink
			: (seconds + 0.3) % 5.35 > 5.21;
	const foregroundArm = typing || grounded;
	const drawArm = (i: 0 | 1) => {
		const near = i === 0;
		const root: Point = [near ? -38 : 40, -181];
		const lift = typing
			? 3.2 *
				((1 + Math.sin(seconds * (near ? 15.5 : 13.6) + (near ? 0.2 : 2.9))) /
					2) **
					2
			: 0;
		const reach = typing ? Math.sin(seconds * (near ? 4.1 : 3.7) + i) * 2.2 : 0;
		const end: Point = [ends[i][0] + reach, ends[i][1] - bob - lift * 0.24];
		// In the desk pose both elbows bend down, with the rear arm foreshortened.
		const distance = Math.hypot(end[0] - root[0], end[1] - root[1]);
		const length = typing
			? near
				? 57
				: 41
			: grounded
				? Math.max(distance / 1.97, Math.min(54, Math.max(24, distance * 0.65)))
				: pose === 'open'
					? 54
					: 56;
		const bend = near || foregroundArm ? 1 : -1;
		const sleeve = foregroundArm ? (near ? coat : trim) : near ? trim : coat;
		const joint =
			grounded && !typing ? getLimbJoint(root, end, length, bend) : null;
		return (
			<g>
				<Limb
					root={root}
					end={end}
					length={length}
					bend={bend}
					color={line}
					width={typing ? 25 : grounded ? 24 : 30}
				/>
				<Limb
					root={root}
					end={end}
					length={length}
					bend={bend}
					color={sleeve}
					width={typing ? 20 : grounded ? 19 : 24}
				/>
				{typing ? (
					<g
						transform={`translate(${end}) rotate(${(near ? -6 : -8) - lift * 0.8})`}
					>
						<path
							d={`M5-6q4-3 9-2l5 1 7 ${-1 - lift}q3 0 2 2.6l-7 2.8 9 ${0.5 - lift * 0.3}q2 1 0 3l-8 0.2 5 2.1q2 1.4-0.4 2.7l-10-1.2q-3 3.5-7 1.1L5 5Z`}
							fill={skin}
							stroke={line}
							strokeWidth={1.65}
						/>
						<path
							d="M12 3q3-2 6-1"
							stroke={shade}
							strokeWidth={1.15}
							fill="none"
						/>
					</g>
				) : joint ? (
					<path
						d="M3-5q5-5 10-1l4 1q5 2 3 7l-4 4q-6 4-13-1Z"
						transform={`translate(${end}) rotate(${(Math.atan2(end[1] - joint[1], end[0] - joint[0]) * 180) / Math.PI})`}
						fill={skin}
						stroke={line}
						strokeWidth={2.2}
					/>
				) : (
					<path
						d="M-7-6Q8-12 12-1Q15 8 2 11L-8 7Z"
						transform={`translate(${end})`}
						fill={skin}
						stroke={line}
						strokeWidth={2.6}
					/>
				)}
			</g>
		);
	};

	return (
		<g
			transform={`translate(${x} ${y}) scale(${scale * facing * look.build} ${scale})`}
			strokeLinejoin="round"
			strokeLinecap="round"
		>
			<ellipse cy={6} rx={61} ry={9} fill="#18150f" opacity={0.36} />
			{([0, 1] as const).map((index) => {
				const i = grounded ? (index === 0 ? 1 : 0) : index;
				const foot = footAt(i);
				const root: Point = [
					i === 0 ? -24 : 23,
					-112 + crouch + (grounded ? rise : 0),
				];
				const distance = Math.hypot(foot[0] - root[0], foot[1] - root[1]);
				const length = grounded
					? Math.max(distance / 1.97, Math.min(57, 25 + distance * 0.29))
					: 57;
				const bend = grounded || i === 1 ? -1 : 1;
				return (
					<g key={i}>
						<Limb
							root={root}
							end={foot}
							length={length}
							bend={bend}
							color={line}
							width={30}
						/>
						<Limb
							root={root}
							end={foot}
							length={length}
							bend={bend}
							color={i === 0 ? shade : trim}
							width={23}
						/>
						<path
							d={
								grounded
									? `M${foot[0] - 12} ${foot[1] - 2}q12-1 25 0l10 6q1 4-4 4h-29q-4 0-2-10Z`
									: `M${foot[0] - 10} ${foot[1] + 2}q17-8 35 0l2 6h-39z`
							}
							fill={line}
						/>
					</g>
				);
			})}
			<g
				transform={
					acting && acting.lean !== 0
						? `translate(0 ${bob}) rotate(${acting.lean} 0 -112)`
						: `translate(0 ${bob})`
				}
			>
				{foregroundArm ? null : drawArm(0)}
				{drawArm(1)}
				<path
					d={
						look.garment === 'tunic'
							? 'M-23-212L-48-194L-39-150L-45-106Q0-92 43-108L38-144L51-188L27-208Z'
							: 'M-21-213L-48-194L-30-146L-51-77Q-3-64 52-83L34-148L50-189L27-210Z'
					}
					fill={coat}
					stroke={line}
					strokeWidth={3.6}
				/>
				<path
					d="M-47-194L-23-212L-8-193L-29-140L-29-105L-43-110L-36-154Z"
					fill={trim}
					opacity={0.78}
				/>
				<path
					d="M-39-110Q-26-117-25-151M32-123l-12 12M20-177l16 13"
					fill="none"
					stroke={line}
					strokeWidth={1.6}
					opacity={0.75}
				/>
				<path
					d="M-16-229L-19-205L-2-192L18-203L19-228Z"
					fill={shade}
					stroke={line}
					strokeWidth={3}
				/>
				{look.garment === 'lab' ? (
					<>
						<path
							d="M-20-213L-13-169L-1-184L16-163L24-212L10-206L-1-188L-11-209Z"
							fill={trim}
							stroke={line}
							strokeWidth={2}
						/>
						<path
							d="M6-169L1-83M19-159h16v11H20Z"
							stroke={line}
							strokeWidth={2}
							fill="none"
						/>
						<path
							d="M27-162v5m4-6v6"
							stroke={silhouette ?? '#9ae0ca'}
							strokeWidth={2}
						/>
					</>
				) : (
					<>
						<path
							d="M-22-209L6-179L31-208L40-199L-21-132"
							fill="none"
							stroke={trim}
							strokeWidth={7}
						/>
						<path
							d="M-40-120Q-6-113 38-122"
							fill="none"
							stroke={line}
							strokeWidth={8}
						/>
						<path
							d="M-38-120Q-6-115 37-123l-20 11 7 18"
							fill="none"
							stroke={trim}
							strokeWidth={3.5}
						/>
					</>
				)}
				{look.mark === 'cloth' ? (
					<path
						d="M28-188l-12 10-7 19-16 8 8 7 17-6 15-27Z"
						fill={silhouette ?? '#603b2e'}
						opacity={0.8}
					/>
				) : null}
				{foregroundArm ? drawArm(0) : null}
				<g
					transform={`rotate(${(mood === 'alarm' ? -6 : mood === 'strained' ? 7 : depth > 0 ? (grounded ? -1 + 10 * depth : 9) : -1) + (acting ? acting.headTilt : 0)} 0 -216)`}
				>
					{look.hair === 'knot' ? (
						<path
							d="M-27-280Q-44-283-42-302Q-34-318-15-305Q-9-290-18-279Z"
							fill={line}
							stroke={trim}
							strokeWidth={2.5}
						/>
					) : null}
					<path
						d="M-32-269Q-30-293-1-294Q26-293 32-271L36-249L44-242L36-236L34-221L16-211L0-214L-24-232L-32-246Z"
						fill={skin}
						stroke={line}
						strokeWidth={3.4}
					/>
					<path
						d="M-29-267L-8-277L6-267L1-254L5-235L17-214L0-215L-23-232Z"
						fill={shade}
					/>
					<path
						d="M-23-246Q-37-259-38-245Q-40-236-25-234L-23-241"
						fill={skin}
						stroke={line}
						strokeWidth={2.2}
					/>
					{look.hair === 'shaved' ? (
						<path
							d="M-30-271Q-1-300 28-276Q22-290 0-293Q-25-294-30-271Z"
							fill={shade}
						/>
					) : look.hair === 'hood' ? (
						<path
							d="M-38-234L-49-254L-40-280Q-29-306-3-304Q30-305 41-274L31-250L26-272Q8-287-9-268L-18-236L-12-213Z"
							fill={trim}
							stroke={line}
							strokeWidth={3}
						/>
					) : (
						<>
							<path
								d={
									look.hair === 'swept'
										? 'M-35-248L-43-273L-35-286L-42-292Q-21-309 2-303Q23-302 38-283L29-270L24-284L8-273L-14-270L-17-245L-23-249Z'
										: 'M-34-248Q-50-286-26-294Q7-305 33-280L31-267L24-278L5-274L-11-263L-15-245L-23-250Z'
								}
								fill={line}
							/>
							<path
								d="M-29-280Q-10-296 18-286M-32-274Q-20-287-5-288"
								fill="none"
								stroke={trim}
								strokeWidth={1.8}
								opacity={0.56}
							/>
						</>
					)}
					<path
						d={
							mood === 'alarm'
								? 'M4-261Q17-272 31-263'
								: mood === 'strained'
									? 'M5-264Q17-265 31-261'
									: 'M4-262l12 1 15-3'
						}
						fill="none"
						stroke={line}
						strokeWidth={3.4}
					/>
					<path
						d={blink ? 'M8-255l19 0' : 'M7-253q11-8 24-4q-8 9-24 4Z'}
						fill={silhouette ?? '#e2d4b3'}
						stroke={line}
						strokeWidth={1.7}
					/>
					{blink ? null : (
						<ellipse
							cx={acting ? 23 + 3 * Math.max(-1, Math.min(1, acting.gaze)) : 23}
							cy={-255}
							rx={3.2}
							ry={3.7}
							fill={line}
						/>
					)}
					<path
						d="M31-250l4 12-7 1M-10-241l8 5"
						fill="none"
						stroke={shade}
						strokeWidth={2.6}
					/>
					{look.mark === 'beard' ? (
						<path
							d="M14-231Q23-239 37-233l-2 6-12-3-11 4M2-223l16 8 15-7-5 11-13 4Z"
							fill={line}
						/>
					) : null}
					{acting && acting.mouth > 0.04 ? (
						<path
							d={`M15-227q9-3 17-2q-4 ${(2 + 10 * Math.min(1, acting.mouth)).toFixed(2)}-9 ${(2 + 10 * Math.min(1, acting.mouth)).toFixed(2)}q-6 0-8-${(1 + 7 * Math.min(1, acting.mouth)).toFixed(2)}Z`}
							fill={silhouette ?? '#4a1f1a'}
							stroke={line}
							strokeWidth={1.8}
						/>
					) : (
						<path
							d={
								mood === 'grin'
									? 'M14-228q10 4 20-2q-5 11-20 2Z'
									: mood === 'alarm'
										? 'M15-226q10-8 18-2l-1 6q-9 6-17-4Z'
										: mood === 'strained'
											? 'M15-226Q23-231 32-228l-3 3q-7-2-14 0Z'
											: 'M15-226q9 0 17-3'
							}
							fill={mood === 'calm' ? 'none' : line}
							stroke={line}
							strokeWidth={1.8}
						/>
					)}
				</g>
			</g>
		</g>
	);
};
