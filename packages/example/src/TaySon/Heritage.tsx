import {useId, type FC} from 'react';
import {
	InkFigure,
	type InkFigureProps,
} from '../lib/illustrated-story/InkFigure';
import {InkStage} from '../lib/illustrated-story/InkStage';
import {
	camera,
	cast,
	copper,
	ease,
	ivory,
	mix,
	Place,
	sans,
	serif,
	useSceneClock,
} from './art';
import {Grove} from './Forest';
import {ThatchedHouse, Valley} from './KienMy';
import type {SceneProps} from './timeline';

const milestones = [
	{number: '39', unit: 'TUỔI', year: '1792', note: 'Quang Trung qua đời'},
	{number: '10', unit: 'NĂM', year: '1802', note: 'Triều Tây Sơn tan rã'},
	{number: '< 70', unit: 'NĂM', year: '1858', note: 'Súng nổ ở Đà Nẵng'},
] as const;

export const Heritage: FC<SceneProps> = ({scene}) => {
	const id = useId();
	const {t, p, at, len} = useSceneClock(scene);
	const shot = scene.id;
	const shoulder = shot === 'shoulder';
	const memory = shot === 'memory' && t < at(5);
	const inMemory = shot === 'choice' || shot === 'memory';
	const archive = shot === 'history' || shot === 'numbers';
	const survey = shot === 'survey';
	const overlook =
		(shot === 'request' && t > at(5) - 0.25) ||
		(shot === 'horizon' && t < at(4));
	const ancestor = shot === 'name' && t < at(2);
	const thomScale = shoulder ? 0.94 : 0.95;
	const nhacScale = shoulder ? 0.94 : 0.73;
	const approach = shoulder ? ease(t, at(2) - 0.24, at(2) + 0.83) : 0;
	const press = shoulder
		? ease(t, at(2) + 0.82, at(2) + 1.28) *
			(1 - ease(t, at(2) + 1.72, at(3) + 0.18))
		: 0;
	const descent =
		shot === 'recognition'
			? ease(t, at(0), Math.min(at(1) - 0.2, at(0) + 2.8))
			: 1;
	const flinch = shot === 'recognition' ? ease(t, at(2) + 0.9, at(2) + 1.5) : 0;
	const heroX = shoulder ? mix(336, 458, approach) : inMemory ? 418 : 346;
	const heroY = 421;
	const nhacX = shoulder ? 608 : mix(787, 602, descent) + flinch * 23;
	const nhacY = mix(266, 419, descent);
	const luX = shoulder ? 748 : mix(854, 726, descent) + flinch * 16;
	const luY = mix(268, 421, descent);
	const contactX = nhacX - 39 * nhacScale * cast.nhac.build;
	const contactY = nhacY - nhacScale * (190 - Math.sin(t * 1.8) * 1.8);
	const hand: InkFigureProps['hands'] = [
		[-15, -100],
		[
			mix(52, (contactX - 9 - heroX) / (thomScale * cast.thom.build), press),
			mix(-81, (contactY - 3 - heroY) / thomScale, press),
		],
	];
	const view =
		archive || survey || ancestor
			? camera(512, 288, 1, 512, 288)
			: overlook
				? camera(683, 272, 1.25 + p * 0.14, 603, 266)
				: memory
					? camera(546, 273, 1.06 + p * 0.13, 531, 273)
					: shoulder
						? camera(513, 281, 1.13 + p * 0.075, 503, 276)
						: shot === 'recognition'
							? t < at(1)
								? camera(648, 288, 1.12, 574, 283)
								: camera(548, 279, 1.11 + p * 0.093, 517, 280)
							: shot === 'name'
								? camera(403, 245, 1.56 + p * 0.1, 522, 238)
								: shot === 'rewrite' && t >= at(3) - 0.5
									? camera(341, 217, 1.72, 468, 230)
									: camera(521, 270, 1.024 + p * 0.056, 512, 273);
	const surveyFill = survey ? ease(t, at(1) - 0.12, at(2) + 0.76) : 0;
	const echo = survey ? 1 - ease(t, at(3), len) : 0;
	return (
		<>
			<InkStage ink="#151a15" vignette={archive || survey ? 0.7 : 0.62}>
				<defs>
					<linearGradient id={`${id}-archive`} x1="0" y1="0" x2="1" y2="1">
						<stop stopColor="#25302a" />
						<stop offset=".48" stopColor="#384238" />
						<stop offset="1" stopColor="#201f1b" />
					</linearGradient>
					<linearGradient id={`${id}-clay`} x2="0" y2="1">
						<stop stopColor="#6b664d" />
						<stop offset=".44" stopColor="#89634b" />
						<stop offset="1" stopColor="#382c28" />
					</linearGradient>
					<radialGradient id={`${id}-memory`}>
						<stop stopColor="#ebbd7a" stopOpacity="0" />
						<stop offset="1" stopColor="#5a381e" stopOpacity=".69" />
					</radialGradient>
				</defs>
				<g transform={view}>
					{archive || survey || ancestor || overlook || memory ? (
						<Valley
							seconds={t * 0.67}
							evening={memory || archive || ancestor}
							village={memory || overlook}
						/>
					) : (
						<Grove grade={inMemory ? 'memory' : 'light'} seconds={t} />
					)}
					{ancestor ? (
						<g>
							<rect
								width={1024}
								height={576}
								fill={`url(#${id}-archive)`}
								opacity={0.6}
							/>
							<path
								d="M154 282Q230 208 298 207Q375 204 466 261Q548 322 699 304L867 272M118 346Q231 262 325 272Q448 307 518 343Q708 386 897 304M100 373Q222 309 354 326Q566 425 820 373"
								fill="none"
								stroke="#d7ba85"
								strokeWidth={2}
								opacity={0.43}
							/>
							<path
								d="M304 203Q399 189 438 237Q497 305 625 333"
								pathLength={100}
								strokeDasharray={`${p * 147} 100`}
								fill="none"
								stroke="#ebca8e"
								strokeWidth={2.5}
							/>
							<circle cx={304} cy={203} r={6} fill="#dfb778" />
							<circle
								cx={625}
								cy={333}
								r={6}
								fill="#e0b681"
								opacity={ease(t, at(1) - 0.7, at(1) + 0.5)}
							/>
							{t >= at(1) - 0.55 ? (
								<g opacity={ease(t, at(1) - 0.55, at(1) + 0.35)}>
									<path d="M676 415L665 232" stroke="#2c2c26" strokeWidth={5} />
									<path
										d={`M666 236q49 ${-18 + Math.sin(t * 1.5) * 13} 113-4l-17 46q-58-11-94 6Z`}
										fill="#996249"
										stroke="#422e28"
										strokeWidth={2}
									/>
								</g>
							) : null}
						</g>
					) : null}
					{memory ? (
						<>
							<ThatchedHouse x={642} y={414} scale={2.72} seconds={t} lamp />
							<InkFigure
								x={623}
								y={417}
								scale={0.62}
								facing={-1}
								seconds={t}
								look={cast.father}
								pose="stand"
								mood="calm"
								hands={null}
								silhouette={null}
							/>
							<path
								d="M221 426l192-29 2 8-191 28Z M214 436h70l-10 32h-43ZM366 416h68l-12 30h-45Z"
								fill="#5e4834"
								stroke="#3b3327"
								strokeWidth={3}
							/>
							{[252, 399].map((x, i) => (
								<g key={x} transform={`translate(${x} ${412 - i * 19})`}>
									<path
										d="M-41 19Q-55-11-10-13Q-20-40 9-34Q33-53 34-19Q60-23 46 17Z"
										fill="#546943"
										stroke="#403f2e"
										strokeWidth={2}
									/>
									<path
										d="M-25 8L13-27M1 18l30-37m-46 3 9 19m12-8 12-1"
										stroke="#b6a172"
										fill="none"
										strokeWidth={1.5}
									/>
								</g>
							))}
							{t >= at(3) - 0.35 ? (
								<InkFigure
									x={352}
									y={419}
									scale={0.71}
									facing={1}
									seconds={t}
									look={cast.nhac}
									pose="stand"
									mood="calm"
									hands={null}
									silhouette={null}
								/>
							) : null}
							{t >= at(4) - 0.35 ? (
								<InkFigure
									x={472}
									y={420}
									scale={0.69}
									facing={1}
									seconds={t}
									look={cast.lu}
									pose="stand"
									mood="calm"
									hands={null}
									silhouette={null}
								/>
							) : null}
						</>
					) : null}
					{!archive && !survey && !ancestor && !memory ? (
						<>
							{overlook ? (
								<path
									d="M-140 420Q128 369 329 429Q531 410 768 504L504 639H-160Z"
									fill="#494035"
									stroke="#38342a"
									strokeWidth={3}
								/>
							) : null}
							<InkFigure
								x={heroX}
								y={heroY}
								scale={thomScale}
								facing={1}
								seconds={t}
								look={cast.thom}
								pose={
									approach < 0.999 && approach > 0.001
										? {
												kind: 'stride',
												distance:
													(approach * 122) / (thomScale * cast.thom.build),
												step: 40,
												grade: 0,
												run: false,
											}
										: 'stand'
								}
								mood={shot === 'name' && t >= at(5) ? 'grin' : 'calm'}
								hands={
									shoulder
										? hand
										: [
												[-10, -124],
												[51, -81],
											]
								}
								silhouette={overlook ? '#352e26' : null}
							/>
							<InkFigure
								x={inMemory ? 786 : nhacX}
								y={inMemory ? 266 : nhacY}
								scale={inMemory ? 0.55 : nhacScale}
								facing={-1}
								seconds={t}
								look={cast.nhac}
								pose={
									descent > 0.002 && descent < 0.998
										? {
												kind: 'stride',
												distance:
													(descent * 184) / (nhacScale * cast.nhac.build),
												step: 37,
												grade: -0.83,
												run: false,
											}
										: 'stand'
								}
								mood="alarm"
								hands={null}
								silhouette={overlook ? '#4d392c' : null}
							/>
							<InkFigure
								x={inMemory ? 856 : luX}
								y={inMemory ? 267 : luY}
								scale={inMemory ? 0.49 : 0.69}
								facing={-1}
								seconds={t + 0.43}
								look={cast.lu}
								pose={
									descent > 0.002 && descent < 0.998
										? {
												kind: 'stride',
												distance: (descent * 128) / (0.69 * cast.lu.build),
												step: 38,
												grade: -0.86,
												run: false,
											}
										: 'stand'
								}
								mood="strained"
								hands={
									shot === 'request' && t >= at(1) && t < at(2)
										? [
												[-18, -121],
												[20, -116],
											]
										: null
								}
								silhouette={overlook ? '#43372a' : null}
							/>
							{inMemory ? (
								<path
									d="M963 367Q926 333 887 352Q839 362 826 381Q862 383 889 414L1025 422Z"
									fill="#2f3226"
									opacity={
										ease(
											t,
											inMemory && shot === 'choice'
												? at(2) - 0.35
												: at(5) - 0.38,
											inMemory && shot === 'choice' ? at(2) + 1 : at(5) + 1,
										) * 0.71
									}
								/>
							) : null}
						</>
					) : null}
					{archive ? (
						<>
							<rect
								width={1024}
								height={576}
								fill={`url(#${id}-archive)`}
								opacity=".9"
							/>
							<g stroke="#b19f72" fill="none" opacity={0.48}>
								<path
									d="M76 151h872m-872 253h872M205 344H823m-618 12H823"
									strokeWidth={1}
								/>
								{[258, 512, 766].map((x) => (
									<g key={x}>
										<circle cx={x} cy={258} r={85} strokeDasharray="2 7" />
										<circle cx={x} cy={258} r={77} />
										<path d={`M${x} 332v31m-17-15h34`} />
									</g>
								))}
							</g>
							<path
								d="M71 143L51 143v31m897-31h24v31m-921 218v27h23m875 0h23v-27"
								fill="none"
								stroke="#dbb777"
								strokeWidth="1.6"
								opacity=".58"
							/>
						</>
					) : null}
					{survey ? (
						<>
							<rect width={1024} height={576} fill="#1a2827" opacity={0.35} />
							<path
								d="M-46 319Q246 307 371 247Q527 194 666 269Q790 330 1073 296V583H-64Z"
								fill={`url(#${id}-clay)`}
								stroke="#cab881"
								strokeWidth={2.7}
							/>
							{[0, 1, 2, 3, 4, 5, 6].map((i) => (
								<path
									key={i}
									d={`M-20 ${321 + i * 35}Q229 ${290 + i * 48} 413 ${278 + i * 35}Q531 ${259 + i * 40} 682 ${307 + i * 27}Q787 ${340 + i * 26} 1050 ${323 + i * 34}`}
									fill="none"
									stroke={i % 3 ? '#c39767' : '#51443f'}
									opacity={0.35 + surveyFill * 0.35}
									strokeWidth={i % 2 ? 7 : 2}
								/>
							))}
							<path
								d="M86 434Q249 389 354 413Q476 437 619 404Q766 361 1003 390"
								fill="none"
								stroke="#a3cab5"
								strokeWidth={4}
								pathLength={1}
								strokeDasharray={`${surveyFill} 1`}
								opacity={echo * 0.65}
							/>
							<path
								d="M424 339l20-24 33 3 21 29-16 29-45-8ZM509 357l23-23 30 9 12 23-27 21Z"
								fill="#b68659"
								stroke="#f5cc8d"
								strokeWidth={2}
								opacity={surveyFill}
							/>
							<ellipse
								cx={493}
								cy={365}
								rx={68 - surveyFill * 12}
								ry={47 - surveyFill * 7}
								fill="none"
								stroke="#d9b07b"
								strokeDasharray="3 6"
								opacity={surveyFill * 0.9}
							/>
						</>
					) : null}
					{inMemory ? (
						<rect
							x={-140}
							y={-100}
							width={1320}
							height={780}
							fill={`url(#${id}-memory)`}
							opacity={
								shot === 'choice' ? 1 - ease(t, at(3), len) * 0.68 : 0.74
							}
						/>
					) : null}
					{shot === 'rewrite' && t >= at(3) - 0.6 ? (
						<>
							<path
								d="M-150 485Q132 369 302 445L680 534H1100V611H-150Z"
								fill="#282d22"
								opacity={0.67}
							/>
							<path
								d="M-39 107L85 97L91 257L39 344L-39 403ZM1024 0V575H949L992 254Z"
								fill="#232a21"
								opacity=".55"
							/>
						</>
					) : null}
				</g>
			</InkStage>
			{archive ? (
				<div
					style={{
						position: 'absolute',
						left: 132,
						right: 132,
						top: 175,
						display: 'grid',
						gridTemplateColumns: 'repeat(3, 1fr)',
						color: ivory,
						textAlign: 'center',
					}}
				>
					{milestones.map(({number, unit, year, note}, i) => (
						<div
							key={number}
							style={{
								opacity:
									shot === 'history'
										? ease(t, at(i + 1) - 0.4, at(i + 1) + 0.33)
										: 1,
							}}
						>
							<div
								style={{
									font: `500 72px/.98 ${serif}`,
									fontVariantNumeric: 'lining-nums',
								}}
							>
								{number}
							</div>
							<div
								style={{
									font: `680 13px/2 ${sans}`,
									letterSpacing: 4,
									color: copper,
									marginTop: 8,
								}}
							>
								{unit}
							</div>
							<div style={{font: `500 18px/1.35 ${serif}`, marginTop: 45}}>
								{year} · {note}
							</div>
						</div>
					))}
				</div>
			) : null}
			{shot === 'name' && !ancestor && t < at(4) + 0.1 ? (
				<Place
					name="Nguyễn Huệ"
					heading="NGƯỜI ĐỜI SAU GỌI"
					subheading="Nguyễn Huệ · Quang Trung"
				/>
			) : null}
			{ancestor ? (
				<Place
					name="Sơ đồ ký ức"
					heading="SƠ ĐỒ · KHÔNG THEO TỶ LỆ"
					subheading="Nghệ An → Tây Sơn"
				/>
			) : null}
			{memory && t >= at(2) - 0.2 && t < at(3) ? (
				<Place
					name="Nhà họ Hồ"
					heading="KÝ ỨC HỒ THƠM"
					subheading="Nhà họ Hồ · Ấp Kiên Mỹ"
				/>
			) : null}
			{memory && t >= at(3) && t < at(4) ? (
				<Place name="Hồ Nhạc" heading="ANH CẢ" subheading="Hồ Nhạc" />
			) : null}
			{memory && t >= at(4) ? (
				<Place name="Hồ Lữ" heading="ANH THỨ HAI" subheading="Hồ Lữ" />
			) : null}
			{survey && t > at(1) - 0.2 ? (
				<Place
					name="Siêu Não · Địa chất"
					heading="PHẦN THƯỞNG"
					subheading="Quét địa chất"
				/>
			) : null}
			{shot === 'horizon' && overlook && t < at(2) ? (
				<Place
					name="Phú Xuân"
					heading="CHÍNH SỰ ĐÀNG TRONG"
					subheading="Phú Xuân"
				/>
			) : null}
		</>
	);
};
