import {useId, type FC} from 'react';
import {InkStage} from '../lib/illustrated-story/InkStage';
import {OrbitCore} from '../lib/illustrated-story/OrbitCore';
import {corePalette, ease, mix, Place, useSceneClock} from './art';
import type {SceneProps} from './timeline';

const streaks = Array.from({length: 65}, (_, i) => ({
	a: i * 2.399963,
	start: ((i * 23) % 109) / 109,
	speed: 0.08 + ((i * 43) % 83) / 280,
}));
const skyline = Array.from({length: 24}, (_, i) => ({
	x: i * 48 - 83,
	w: 22 + ((i * 13) % 44),
	h: 38 + ((i * 73) % 229),
}));

export const TimeCrossing: FC<SceneProps> = ({scene}) => {
	const id = useId();
	const {t, p, at, len} = useSceneClock(scene);
	const rewind = scene.id === 'rewind';
	const historic = rewind && t > at(3) - 0.7;
	const valley = rewind ? ease(t, at(4) - 0.55, at(4) + 1.3) : 0;
	const crush = rewind ? 0 : ease(t, at(2), at(4) + 0.3);
	const dusk = rewind
		? 0
		: ease(t, at(4) + 0.35, Math.min(len - 0.3, at(4) + 2.05));
	return (
		<>
			<InkStage ink="#10161b" vignette={0.71}>
				<defs>
					<radialGradient id={`${id}-void`}>
						<stop stopColor={rewind ? '#40686a' : '#52715c'} />
						<stop offset=".4" stopColor="#182e34" />
						<stop offset="1" stopColor="#111921" />
					</radialGradient>
					<linearGradient id={`${id}-paper`} x2="0" y2="1">
						<stop stopColor="#657c79" />
						<stop offset=".64" stopColor="#d0b879" />
						<stop offset="1" stopColor="#5e6446" />
					</linearGradient>
				</defs>
				<rect width={1024} height={576} fill={`url(#${id}-void)`} />
				<g
					transform={`translate(${531 + p * 29} 265) rotate(${p * 17 - 10}) scale(1 .59)`}
				>
					{Array.from({length: 13}, (_, i) => {
						const r = (i * 61 + 35 - ((t * 31) % 61)) * (1 - crush * 0.78);
						if (r <= 0) return null;
						return (
							<ellipse
								key={i}
								rx={r}
								ry={r * 0.96}
								fill="none"
								stroke={i % 3 ? '#79b6aa' : '#e9ca8d'}
								opacity={(1 - dusk) * Math.max(0.05, 0.52 - i * 0.032)}
								strokeWidth={i % 3 ? 1.1 : 2}
								strokeDasharray={i % 3 ? '3 12 41 13' : '120 23'}
							/>
						);
					})}
					<OrbitCore
						x={0}
						y={0}
						radius={mix(43, 12, crush)}
						seconds={t * 0.67}
						energy={1 - crush * 0.81}
						palette={corePalette}
					/>
				</g>
				{streaks.map(({a, start, speed}, i) => {
					const q = (start + t * speed) % 1;
					const r = 17 + q ** 2 * 721;
					const c = Math.cos(a),
						s = Math.sin(a);
					return (
						<path
							key={i}
							d={`M${530 + c * r * 0.75} ${265 + s * r * 0.46}L${530 + c * r} ${265 + s * r * 0.64}`}
							stroke={i % 3 ? '#c1e3bb' : '#f7bd83'}
							strokeWidth={0.75 + q * 1.55}
							opacity={Math.sin(q * Math.PI) * 0.66 * (1 - dusk)}
						/>
					);
				})}
				{historic ? (
					<g>
						<g opacity={ease(t, at(3) - 0.7, at(3) + 0.4) * (1 - valley)}>
							<rect
								width={1024}
								height={363}
								fill={`url(#${id}-paper)`}
								opacity=".33"
							/>
							<g transform={`translate(${-(t - at(3)) * 9} ${valley * 290})`}>
								{skyline.map(({x, w, h}, i) => (
									<g key={i} opacity={0.43 + (i % 4) * 0.15}>
										<path
											d={`M${x} 448v${-h}l${w * 0.52} -13l${w * 0.48} 17V448Z`}
											fill={i % 3 ? '#253d42' : '#38525a'}
											stroke="#87aaa0"
											strokeWidth={1.1}
										/>
										<path
											d={`M${x + w * 0.5} ${435 - h}V424M${x + w * 0.7} ${444 - h}V427`}
											stroke="#91bdaf"
											strokeWidth={1.5}
											opacity=".68"
										/>
									</g>
								))}
								<path
									d="M-120 410Q472 395 1167 414M-120 420Q472 404 1167 425M-120 431Q478 418 1167 436"
									stroke="#dad2ad"
									strokeWidth={6}
									fill="none"
								/>
							</g>
						</g>
						<g
							opacity={valley}
							transform={`translate(0 ${mix(65, 0, valley)})`}
						>
							<path
								d="M0 342L165 238L217 246L343 190L397 205L470 239L531 222L730 251L775 195L829 188L1024 297V576H0Z"
								fill="#66765d"
							/>
							<path
								d="M0 366Q288 255 490 310Q795 236 1024 339V576H0Z"
								fill="#526746"
							/>
							{Array.from({length: 9}, (_, i) => (
								<path
									key={i}
									d={`M-50 ${362 + i * 23}Q${216 + i * 15} ${296 + i * 12} 542 ${331 + i * 27}T1110 ${331 + i * 31}`}
									fill="none"
									stroke={i % 2 ? '#ac9b65' : '#a6b290'}
									strokeWidth={5 + i * 1.3}
									opacity={0.65}
								/>
							))}
							<path
								d="M-50 449Q259 429 510 457T1060 452M-50 471Q259 454 510 483T1060 478"
								fill="none"
								stroke="#d5bc7c"
								strokeWidth={3}
								opacity=".7"
							/>
						</g>
					</g>
				) : null}
				{!rewind ? (
					<>
						<path
							d="M422 395Q512 295 619 390Q541 438 422 395Z"
							fill="#393c2e"
							opacity={crush * 0.88}
						/>
						<path
							d="M456 369Q454 323 490 306L490 278Q514 269 546 278L543 304Q581 325 581 365Q581 409 522 417Q464 408 456 369Z"
							fill="#a67f56"
							fillOpacity={crush * 0.85}
							stroke="#d5b27d"
							strokeOpacity={crush * 0.88}
							strokeWidth={2.2}
						/>
						<path
							d="M501 288L493 328L524 349L500 373L527 410M522 350L557 338"
							fill="none"
							stroke="#4d4d35"
							strokeWidth={4}
							opacity={ease(t, at(4) - 0.35, at(4) + 0.6)}
						/>
						<rect width={1024} height={576} fill="#111b14" opacity={dusk} />
					</>
				) : null}
			</InkStage>
			{!rewind && t > at(1) - 0.35 && t < at(2) + 1 ? (
				<Place
					name="Điểm đến"
					heading="XỨ ĐÀNG TRONG"
					subheading="Phủ Quy Nhơn · 1771"
				/>
			) : null}
		</>
	);
};
