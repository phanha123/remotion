import {useId, type FC} from 'react';
import {
	InkFigure,
	type InkFigureProps,
} from '../lib/illustrated-story/InkFigure';
import {InkStage} from '../lib/illustrated-story/InkStage';
import {InstrumentReadout} from '../lib/illustrated-story/InstrumentReadout';
import {OrbitCore} from '../lib/illustrated-story/OrbitCore';
import {
	camera,
	cast,
	corePalette,
	ease,
	mix,
	Place,
	useSceneClock,
} from './art';
import type {SceneProps} from './timeline';

export const Laboratory: FC<SceneProps> = ({scene}) => {
	const id = useId();
	const {t, p, at} = useSceneClock(scene);
	const shot = scene.id;
	const doorClose =
		shot === 'door'
			? ease(t, at(4), at(4) + 0.76)
			: ['sync', 'deadline', 'upload', 'whiteout'].includes(shot)
				? 1
				: 0;
	const stability =
		shot === 'whiteout'
			? 1
			: shot === 'upload'
				? 0.86
				: shot === 'deadline'
					? 0.72 + p * 0.2
					: 0.3 + p * 0.24;
	const alarm = 0.31 + 0.32 * (0.5 + Math.sin(t * 4.1) * 0.5);
	const blast = shot === 'whiteout' ? ease(t, at(1) - 0.18, at(1) + 0.58) : 0;
	const eclipse = shot === 'whiteout' ? ease(t, at(3) - 0.8, at(3) + 1.2) : 0;
	const view =
		shot === 'core'
			? camera(664, 239, 1.35 + p * 0.18, 550, 264)
			: shot === 'door'
				? t < at(2) || t >= at(4)
					? camera(205, 275, 1.45 + p * 0.12, 430, 277)
					: camera(360, 308, 1.46, 452, 282)
				: shot === 'evacuate' && t > at(2)
					? camera(277, 289, 1.2, 455, 306)
					: shot === 'console'
						? camera(
								362,
								310,
								t < at(2) ? 1.55 + p * 0.13 : 1.33 + p * 0.09,
								484,
								292,
							)
						: shot === 'deadline'
							? t < at(2)
								? camera(555, 257, 1.15 + p * 0.2, 514, 261)
								: camera(356, 258, 1.85, 472, 278)
							: shot === 'upload'
								? camera(451, 267, 1.11 + p * 0.13, 444, 260)
								: camera(
										493,
										273,
										1 + (shot === 'hookLab' ? 0.08 : 0.035) * p,
										493,
										273,
									);
	const readout =
		(shot === 'alarm' && t < at(2)) ||
		(shot === 'evacuate' && t < at(2)) ||
		(shot === 'sync' && t < at(4)) ||
		(shot === 'upload' && t >= at(2) && t < at(3));
	const state =
		shot === 'evacuate'
			? '85%'
			: shot === 'sync'
				? '99,4%'
				: shot === 'upload'
					? 'ĐANG TẢI'
					: '99%';
	const doorGrip: InkFigureProps['hands'] = [
		[-25, -115],
		[-87, -176],
	];
	return (
		<>
			<InkStage ink="#0c1116" vignette={0.68}>
				<defs>
					<linearGradient id={`${id}-room`} x2="0" y2="1">
						<stop stopColor="#161c23" />
						<stop offset=".55" stopColor="#343e43" />
						<stop offset="1" stopColor="#252b31" />
					</linearGradient>
					<linearGradient id={`${id}-floor`} x2="0" y2="1">
						<stop stopColor="#435454" />
						<stop offset=".38" stopColor="#31373a" />
						<stop offset="1" stopColor="#131b24" />
					</linearGradient>
					<linearGradient id={`${id}-metal`} x2="0" y2="1">
						<stop stopColor="#505f5d" />
						<stop offset=".28" stopColor="#28363d" />
						<stop offset=".83" stopColor="#151d27" />
						<stop offset="1" stopColor="#536365" />
					</linearGradient>
					<radialGradient id={`${id}-red`}>
						<stop stopColor="#eb6150" stopOpacity=".84" />
						<stop offset=".35" stopColor="#ad302b" stopOpacity=".38" />
						<stop offset="1" stopColor="#931b25" stopOpacity="0" />
					</radialGradient>
					<radialGradient id={`${id}-mist`}>
						<stop stopColor="#daf1d9" stopOpacity=".28" />
						<stop offset="1" stopColor="#83a5a7" stopOpacity="0" />
					</radialGradient>
				</defs>
				<rect width={1024} height={576} fill="#182028" />
				<g transform={view}>
					<rect
						x={-450}
						y={-260}
						width={1960}
						height={1110}
						fill={`url(#${id}-room)`}
					/>
					<path
						d="M-280 383L375 319H919L1320 359L1290 720H-200Z"
						fill={`url(#${id}-floor)`}
					/>
					<path
						d="M-200 404L492 319M-20 660L514 323M328 609L578 326M662 610L639 320M1007 600L693 320M1200 520L744 320M-99 468L1150 444M-30 519L1210 513M-75 419L1120 391"
						fill="none"
						stroke="#657476"
						strokeWidth={2}
						opacity={0.25}
					/>
					<path
						d="M-140 372L290 231L334 106Q474-16 662-18Q871-35 1028 112L1180 305V-140H-170Z"
						fill="#15191f"
					/>
					<path
						d="M333 300L347 130Q481 6 662 6Q832 1 963 105L997 305"
						fill="none"
						stroke="#1b2229"
						strokeWidth={40}
					/>
					<path
						d="M333 299L352 133Q483 20 662 14Q830 10 952 111L982 307"
						fill="none"
						stroke="#637771"
						strokeWidth={3}
						opacity={0.77}
					/>
					<path
						d="M-78 85L113 39H335L386 109L335 129L304 96H110L-78 147Z"
						fill="#20252c"
						stroke="#5c4a45"
						strokeWidth={2}
					/>
					<path
						d="M-80 164L128 109H303M-104 179L135 122H262M26 196L101 173M28 205L99 182"
						stroke="#80716b"
						fill="none"
						strokeWidth={2}
						opacity={0.57}
					/>
					<path
						d="M90 332V158L127 132H248L284 160V339L251 347H126Z"
						fill={`url(#${id}-metal)`}
						stroke="#15191e"
						strokeWidth={8}
					/>
					<path
						d="M118 329V164L139 149H240L259 169V335Z"
						fill="#100e15"
						stroke="#d59175"
						strokeOpacity={0.78}
						strokeWidth={3}
					/>
					<path d="M129 327V175L145 160H234L249 175V332Z" fill="#5a3434" />
					<path
						d="M132 178H246M132 201H247M131 261H248M132 302H248"
						opacity={0.54}
						stroke="#b77559"
						strokeWidth={2}
					/>
					<path
						d="M144 166H236"
						stroke="#ffb69a"
						strokeWidth={4}
						opacity={0.7}
					/>
					{shot === 'door' && doorClose < 0.74 ? (
						<InkFigure
							x={188}
							y={333}
							scale={0.63}
							facing={1}
							seconds={t}
							look={cast.aide}
							pose="stand"
							mood="alarm"
							hands={doorGrip}
							silhouette={null}
						/>
					) : null}
					<path
						d={`M122 164L139 147H${126 + doorClose * 61}V334H122ZM${254 - doorClose * 67} 147H241L260 169V335H${254 - doorClose * 67}Z`}
						fill="#494953"
						stroke="#996758"
						strokeWidth={2}
					/>
					<path
						d="M115 341L260 345L293 365L112 360L88 350Z"
						fill="#3e4346"
						stroke="#667a79"
						strokeWidth={2}
					/>
					<ellipse
						cx={195}
						cy={131}
						rx={222}
						ry={138}
						fill={`url(#${id}-red)`}
						opacity={alarm}
					/>
					<path
						d="M141 127L236 127M880 83L943 106M40 318L67 313"
						stroke="#f48868"
						strokeWidth={4}
						opacity={0.55 + alarm * 0.4}
					/>
					<path
						d="M435 107L532 50L765 49L890 104L836 118H491Z"
						fill={`url(#${id}-metal)`}
						stroke="#526866"
						strokeWidth={2}
					/>
					<path
						d="M485 113L583 123H707L820 112M528 67H764M567 88H739"
						fill="none"
						stroke="#86b4a8"
						strokeWidth={2}
						opacity={0.57}
					/>
					<path
						d="M478 309L493 121M826 119L857 314M542 122L520 314M778 121L800 311"
						stroke="#7e9b91"
						strokeWidth={3}
						opacity={0.56}
					/>
					<path
						d="M440 328L519 301H802L889 328L907 371L783 396H521L421 371Z"
						fill={`url(#${id}-metal)`}
						stroke="#151e26"
						strokeWidth={5}
					/>
					<ellipse
						cx={662}
						cy={328}
						rx={217}
						ry={28}
						fill="#16262a"
						stroke="#628a86"
						strokeWidth={3}
					/>
					<ellipse
						cx={662}
						cy={330}
						rx={144}
						ry={15}
						fill="#363a3b"
						stroke="#9dc6b2"
						strokeWidth={2}
						opacity={0.74}
					/>
					<ellipse
						cx={663}
						cy={363}
						rx={285}
						ry={76}
						fill={`url(#${id}-mist)`}
					/>
					{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
						<path
							key={i}
							d={`M${491 + i * 37} ${354 + (4 - Math.abs(i - 4)) * 5}l13 0l3 8h-13Z`}
							fill={i % 3 === 0 ? '#df926d' : '#9abab0'}
							opacity={0.45 + alarm * 0.5}
						/>
					))}
					<OrbitCore
						x={664}
						y={229}
						radius={72 + stability * 19}
						seconds={t}
						energy={stability}
						palette={corePalette}
					/>
					{Array.from({length: 18}, (_, i) => {
						const a = i * 2.399 + t * (0.25 + stability * 0.52);
						const r = 63 + ((i * 11) % 98);
						return (
							<circle
								key={i}
								cx={664 + Math.cos(a) * r * 1.15}
								cy={229 + Math.sin(a) * r * 0.73}
								r={i % 5 === 0 ? 2.1 : 0.9}
								fill="#e3ffde"
								opacity={0.25 + (0.38 * ((i * 31) % 11)) / 10}
							/>
						);
					})}
					{shot === 'evacuate' && t > at(2) - 0.5 && t < at(3)
						? [3, 2, 1, 0].map((i) => {
								const initialX = 570 + i * 151;
								const move = ease(
									t,
									at(2) - 0.55 + i * 0.26,
									at(3) - 0.6 + i * 0.13,
								);
								const x = mix(initialX, 184, move);
								const scale = mix(0.59, 0.41, move);
								return move >= 0.999 ? null : (
									<g key={i} opacity={1 - ease(move, 0.9, 1)}>
										<InkFigure
											x={x}
											y={mix(466 - i * 12, 334, ease(move, 0.27, 1))}
											scale={scale}
											facing={-1}
											seconds={t + i}
											look={cast.aide}
											pose={{
												kind: 'stride',
												distance: (initialX - x) / (scale * cast.aide.build),
												step: 43,
												grade: -0.19,
												run: true,
											}}
											mood="alarm"
											hands={null}
											silhouette={i % 2 === 0 ? '#b5b7a6' : '#7c8278'}
										/>
									</g>
								);
							})
						: null}
					<path
						d="M387 379L450 350L491 347L520 374L510 475L389 504Z"
						fill="#131b24"
						stroke="#4b595c"
						strokeWidth={3}
					/>
					<path
						d="M401 395L492 374L503 384L493 461L402 485Z"
						fill="none"
						stroke="#6d7e77"
						strokeWidth={2}
						opacity={0.6}
					/>
					<path
						d="M421 393L424 464L431 465L428 392M440 390L443 459L450 457L447 388M459 386L462 454L469 452L466 385"
						fill="#374751"
					/>
					<path
						d="M376 349L454 316L484 321L520 349L490 368L408 391Z"
						fill="#26383e"
						stroke="#628783"
						strokeWidth={3}
					/>
					<path
						d="M390 336L453 313L491 325L410 354Z"
						fill="#2e7976"
						fillOpacity=".51"
						stroke="#9cdccc"
						strokeWidth={1.5}
					/>
					{[0, 1, 2, 3].map((i) => (
						<path
							key={i}
							d={`M${397 + i * 4} ${337 + i * 3.5}L${454 + i * 8} ${317 + i * 3.2}`}
							stroke="#9ad9c6"
							strokeDasharray="6 3"
							opacity=".8"
						/>
					))}
					<InkFigure
						x={351}
						y={486}
						scale={0.9}
						facing={1}
						seconds={t}
						look={cast.phong}
						pose={
							shot === 'deadline' || shot === 'upload' || shot === 'whiteout'
								? 'stand'
								: 'typing'
						}
						mood={shot === 'deadline' && t >= at(3) ? 'grin' : 'calm'}
						hands={null}
						silhouette={null}
					/>
					<path
						d="M189 424L224 494L246 537L238 606L151 606L118 464Z"
						fill="#182027"
						stroke="#3a3f40"
						strokeWidth={3}
					/>
					<path
						d="M-245 446L54 468L133 540L179 687H-252ZM967-121L975 99L1016 155L1034 351L1013 580L1218 733V-121Z"
						fill="#191921"
						fillOpacity=".94"
						stroke="#48403c"
						strokeWidth={3}
					/>
				</g>
				{blast > 0 ? (
					<>
						<circle
							cx={665}
							cy={228}
							r={104 + blast * 780}
							fill="#dcead7"
							opacity={blast * (1 - eclipse)}
						/>
						<rect
							width={1024}
							height={576}
							fill="#edf4e4"
							opacity={blast * (1 - eclipse)}
						/>
						<rect width={1024} height={576} fill="#101b22" opacity={eclipse} />
						<circle
							cx={665}
							cy={228}
							r={4 - eclipse * 2.6}
							fill="#cde5d4"
							opacity={eclipse * 0.8}
						/>
					</>
				) : null}
			</InkStage>
			{shot === 'hookLab' ? (
				<Place
					name="Phòng thí nghiệm"
					heading="MỘT GIÂY TRƯỚC"
					subheading="Thế kỷ XXI"
				/>
			) : null}
			{readout ? (
				<div style={{position: 'absolute', top: 101, left: 58, width: 265}}>
					<InstrumentReadout
						label="Siêu Não"
						status={shot === 'evacuate' ? 'Sơ tán' : 'Đồng bộ'}
						level={shot === 'evacuate' ? 'critical' : 'normal'}
						value={state}
						numeric={shot !== 'upload'}
						detail={shot === 'evacuate' ? 'Trường giam giữ suy giảm' : null}
						density="compact"
						footer={
							shot === 'alarm' || shot === 'sync'
								? {kind: 'progress', amount: shot === 'alarm' ? 0.99 : 0.994}
								: null
						}
						visibility={1}
					/>
				</div>
			) : null}
		</>
	);
};
