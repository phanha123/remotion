import {useId, type FC} from 'react';
import {
	InkFigure,
	type InkFigureProps,
} from '../lib/illustrated-story/InkFigure';
import {InkStage} from '../lib/illustrated-story/InkStage';
import {TigerIllustration} from '../lib/illustrated-story/TigerIllustration';
import {camera, cast, ease, Place, useSceneClock} from './art';
import type {SceneProps} from './timeline';

const trunks = Array.from({length: 28}, (_, i) => ({
	x: i * 56 - 209 + ((i * 19) % 31),
	lean: ((i * 37) % 113) - 58,
	w: 8 + ((i * 13) % 34),
	y: 295 + ((i * 7) % 73),
}));
const litter = Array.from({length: 77}, (_, i) => ({
	x: ((i * 163) % 1441) - 211,
	y: 343 + ((i * 47) % 248),
	a: (i * 131) % 360,
	size: 0.38 + ((i * 53) % 127) / 100,
}));

export const Grove: FC<{
	seconds: number;
	grade: 'light' | 'memory' | 'dark';
}> = ({seconds, grade}) => {
	const id = useId();
	const amber = grade === 'memory';
	const subdued = grade === 'dark';
	return (
		<>
			<defs>
				<linearGradient id={`${id}-green`} x2="0" y2="1">
					<stop
						stopColor={amber ? '#584936' : subdued ? '#1e392e' : '#213b2f'}
					/>
					<stop
						offset=".46"
						stopColor={amber ? '#b58e56' : subdued ? '#626944' : '#79885b'}
					/>
					<stop offset="1" stopColor="#4d452c" />
				</linearGradient>
				<linearGradient id={`${id}-soil`} x2="0" y2="1">
					<stop
						stopColor={amber ? '#85623d' : subdued ? '#524834' : '#7b6540'}
					/>
					<stop offset="1" stopColor="#2a281f" />
				</linearGradient>
				<linearGradient id={`${id}-bark`}>
					<stop stopColor="#17271d" />
					<stop offset=".77" stopColor={amber ? '#624b31' : '#485138'} />
					<stop offset="1" stopColor="#282e22" />
				</linearGradient>
				<linearGradient id={`${id}-beam`} x1=".93" y1="0" x2=".16" y2="1">
					<stop stopColor="#fff0aa" stopOpacity=".6" />
					<stop offset=".61" stopColor="#fce3a0" stopOpacity=".22" />
					<stop offset="1" stopColor="#ffe38e" stopOpacity="0" />
				</linearGradient>
				<radialGradient id={`${id}-mist`}>
					<stop stopColor="#fff1a4" stopOpacity=".47" />
					<stop offset="1" stopColor="#dfa85a" stopOpacity="0" />
				</radialGradient>
			</defs>
			<rect
				x={-245}
				y={-176}
				width={1540}
				height={928}
				fill={`url(#${id}-green)`}
			/>
			<ellipse
				cx={811}
				cy={175}
				rx={497}
				ry={264}
				fill={`url(#${id}-mist)`}
				opacity={subdued ? 0.43 : 0.85}
			/>
			{trunks.map(({x, lean, w, y}, i) => (
				<g key={i} opacity={0.21 + (i % 4) * 0.145}>
					<path
						d={`M${x + lean} -180Q${x + lean / 2} 131 ${x} ${y}l${w * 2.3} 2Q${x + w * 1.4} 136 ${x + lean + w} -174Z`}
						fill={i % 3 === 0 ? '#304435' : '#344932'}
					/>
					<path
						d={`M${x + w} ${y - 61}q${-w * 0.9} -48 ${lean - 11} -144m${-lean + 18} 68q29 -67 99 -107`}
						stroke="#314632"
						strokeWidth={Math.max(3, w / 4)}
						fill="none"
					/>
					<path
						d={`M${x} ${38 + ((i * 67) % 134)}q-81-23-56-66q-16-66 42-73q32-51 86-3q67 10 48 45q38 23 8 52q-69 35-128 45Z`}
						fill={i % 2 ? '#3f5135' : '#293e2c'}
					/>
				</g>
			))}
			<path
				d="M-270 354Q8 297 173 325Q388 353 582 324Q724 300 844 326Q1035 313 1295 365V711H-267Z"
				fill={`url(#${id}-soil)`}
			/>
			<path
				d="M-215 383Q132 322 345 370Q511 407 714 348Q926 316 1197 404Q1029 364 783 407Q512 501 258 406Q52 362-215 448Z"
				fill="#ab7751"
				opacity={0.25}
			/>
			<path
				d="M-202 479Q-7 388 121 400Q323 461 438 458Q545 468 620 422Q543 505 429 514Q245 531 97 453Q38 450-202 504ZM578 545Q823 420 1147 462L1270 594Z"
				fill="#342b22"
				opacity={0.54}
			/>
			<path
				d="M75-94L330-98Q258 59 247 163L229 256Q233 322 298 364Q268 371 228 351Q218 395 182 417Q187 394 157 380Q117 383 91 404Q99 363 116 336Q124 216 117 172Q68 140-43 153L-61 113Q68 93 103 106Q98 38 75-94Z"
				fill={`url(#${id}-bark)`}
				stroke="#20291d"
				strokeWidth={4}
			/>
			<path
				d="M128-14Q154 55 151 163L142 311Q143 346 108 377M210-14Q178 86 196 143Q210 195 190 274Q170 339 187 390M226 44Q208 113 215 188L204 298Q210 334 254 348M-85 116Q24 119 109 137"
				stroke={amber ? '#906b47' : '#697052'}
				strokeOpacity=".61"
				strokeWidth={3}
				fill="none"
			/>
			<path
				d="M125 188Q152 150 176 164Q184 186 146 221Q138 257 151 285Q120 279 128 246Q147 216 125 188ZM200 331Q188 357 203 383L188 405Q167 359 200 331Z"
				fill="#2c3424"
				opacity={0.81}
			/>
			<path
				d="M675 355L712 307L752 283L784 258L853 262L917 302L965 355Q843 370 785 363Z"
				fill={amber ? '#786043' : '#5d6351'}
				stroke="#343b2e"
				strokeWidth={3}
			/>
			<path
				d="M714 308L758 283L784 258L853 262L887 280L815 289L782 306Z"
				fill={amber ? '#ba9868' : '#91967a'}
			/>
			<path
				d="M784 306L814 289L888 280L920 308L862 315L834 352L776 362Z"
				fill="#414c3d"
				opacity={0.71}
			/>
			<path
				d="M694 341l38-14 71 8m54-28 42-10 27 18m-144-19-23 15m35 37 26-19 35-2"
				fill="none"
				stroke="#2c3a2e"
				opacity={0.88}
				strokeWidth={2}
			/>
			<path
				d="M776 257Q828 250 855 260L874 268L795 265L760 277Z"
				fill="#66764a"
			/>
			<g opacity={subdued ? 0.3 : 0.72}>
				<path d="M839-42L885-35L536 388L399 407Z" fill={`url(#${id}-beam)`} />
				<path d="M955-36L1009-43L728 398L599 456Z" fill={`url(#${id}-beam)`} />
				<path d="M741-40L773-49L451 304L369 356Z" fill={`url(#${id}-beam)`} />
			</g>
			{litter.map(({x, y, a, size}, i) => (
				<path
					key={i}
					d="M-10 1Q-2-5 10-2L3 2Q-3 4-10 1Z"
					transform={`translate(${x} ${y}) rotate(${a}) scale(${size})`}
					fill={['#ab794b', '#6f633e', '#bea46a', '#3c3927'][i % 4]}
					opacity={0.37 + (i % 3) * 0.11}
				/>
			))}
			{Array.from({length: 20}, (_, i) => (
				<circle
					key={i}
					cx={298 + i * 31 + Math.sin(seconds * 0.39 + i) * 30}
					cy={80 + ((i * 67) % 337) + Math.cos(seconds * 0.37 + i) * 16}
					r={i % 3 === 0 ? 1.7 : 0.9}
					fill="#fff1aa"
					opacity={subdued ? 0.19 : 0.22 + (i % 4) * 0.09}
				/>
			))}
		</>
	);
};

const Fronds: FC<{seconds: number; gust: number; high: boolean}> = ({
	seconds,
	gust,
	high,
}) => (
	<g fill="#18271d" stroke="#202c20" strokeWidth={1.7}>
		<path d="M-270-140H-31Q23 10 21 94Q28 176 39 252L28 366L74 448L67 627H-271ZM1034-154L971 15Q957 131 985 199L995 296L975 403L916 513L981 657H1301V-160Z" />
		{[-72, 46, 134, 249, 349, 523, 707, 862, 930, 1021, 1133].map((x, i) => (
			<g
				key={x}
				transform={`translate(${x} ${(high ? -80 : -9) + ((i * 13) % 37)}) rotate(${Math.sin(seconds * 0.77 + i) * 4 + gust * (i % 2 ? 12 : -7)}) scale(${0.9 + (i % 3) * 0.26})`}
			>
				<path d="M-73-51Q-52 18 3 63Q29 71 73 44Q63 83 35 82Q83 81 121 57Q120 94 72 104Q14 102-26 56Z" />
				<path d="M7 37Q48 73 51 136Q26 117 21 110Q12 91 7 37ZM-24 37Q-60 69-56 119Q-20 79-24 37Z" />
			</g>
		))}
		{[-130, 28, 100, 170, 881, 971, 1040, 1110].map((x, i) => (
			<path
				key={x}
				d="M0 0Q-23-71-73-114Q-35-109-15-79Q-31-118-25-164Q-3-143 8-83Q26-133 58-153Q50-116 19-71Q104-107 123-83Q79-85 35-38Q76-59 101-21Q65-42 23 0Z"
				transform={`translate(${x} ${514 + ((i * 23) % 59)}) scale(${0.63 + (i % 4) * 0.15}) rotate(${Math.sin(seconds * 0.65 + i) * 4 + gust * 8})`}
			/>
		))}
	</g>
);

const Palm: FC<{seconds: number; lab: boolean; brace: number}> = ({
	seconds,
	lab,
	brace,
}) => {
	const skin = lab ? cast.phong.skin : cast.thom.skin;
	const shade = lab ? cast.phong.shade : cast.thom.shade;
	return (
		<g
			transform={`translate(${Math.sin(seconds * 2) * 1.2} ${-8 * brace})`}
			strokeLinejoin="round"
			strokeLinecap="round"
		>
			<ellipse
				cx={610}
				cy={411 + 8 * brace}
				rx={251}
				ry={25}
				fill="#191a16"
				opacity={0.47 - brace * 0.18}
			/>
			<path
				d="M-102 240Q121 222 268 263Q368 296 469 306L502 379Q388 437 302 429Q173 447-70 414Z"
				fill={lab ? cast.phong.coat : cast.thom.coat}
				stroke="#26251b"
				strokeWidth={5}
			/>
			<path
				d="M334 271Q381 288 448 297L469 307L497 380L475 396Q453 386 438 394L400 403Q405 348 334 271Z"
				fill={lab ? cast.phong.trim : cast.thom.trim}
			/>
			<path
				d="M469 306Q512 278 558 296Q594 300 645 329L700 324Q727 322 750 342L803 374Q821 387 807 403Q798 410 783 403L726 371L690 368L751 403Q766 418 754 429Q745 434 728 427L650 389L694 420Q710 433 695 446Q683 453 672 441L601 410L567 410Q529 425 506 409Q480 395 475 369Z"
				fill={skin}
				stroke="#382a1e"
				strokeWidth={4}
			/>
			<path
				d="M484 335Q518 352 550 331L600 340L633 359Q656 373 643 387L608 379L570 367Q535 378 515 378Q502 380 493 390M685 357l49 11 57 30M614 395l59 28 15 12M648 377l69 30 27 14"
				fill="none"
				stroke={shade}
				strokeWidth={4}
			/>
			<path
				d="M537 313q59 0 102 33m52-3 32 3 22 14m-92 25 45 18m-69 5 39 20"
				stroke="#f0bf81"
				strokeOpacity=".55"
				strokeWidth={2.5}
				fill="none"
			/>
		</g>
	);
};

export const Forest: FC<SceneProps> = ({scene}) => {
	const id = useId();
	const {t, p, at, len} = useSceneClock(scene);
	const shot = scene.id;
	const opening = shot === 'hookPursuit' || shot === 'hookIdentity';
	const palm = shot === 'palm';
	const portrait =
		(shot === 'hookPursuit' && t >= at(1) - 0.6) ||
		(shot === 'fiveSteps' && t >= at(2) - 0.45 && t < at(3)) ||
		(shot === 'brothers' && t < at(1) - 0.6);
	const canopy = (shot === 'wake' && t < at(4)) || shot === 'silence';
	const airborne = shot === 'leap' || shot === 'slowTime';
	const jump =
		shot === 'leap'
			? ease(t, 0.15, at(1) + 0.25)
			: shot === 'slowTime'
				? 1 + p * 0.38
				: 0;
	const loss = shot === 'injury' ? ease(t, at(1) + 0.3, at(2) + 0.3) : 0;
	const stillness = shot === 'silence' ? ease(t, at(2) - 0.3, len - 0.3) : 0;
	const gust =
		shot === 'collision'
			? (1 - ease(t, 0.55, 2.2)) * ease(t, 0.06, 0.45)
			: shot === 'silence'
				? (1 - stillness) * 0.7
				: shot === 'leap'
					? jump * 0.7
					: 0;
	const lookout = shot === 'brothers' && t >= at(1) - 0.6 && t < at(5);
	const retreat = shot === 'signal' ? ease(t, at(2) + 0.1, at(3)) : 0;
	const thomX = 311 - retreat * 64 - loss * 70;
	const recovery =
		shot === 'aftermath' ? ease(t, at(2) - 0.3, at(2) + 1.15) : 0;
	const focus =
		palm || canopy
			? camera(512, palm ? 297 : 175, 1 + p * 0.06, 512, palm ? 297 : 247)
			: portrait
				? camera(678, 278, 1.06 + p * 0.08, 536, 265)
				: lookout
					? camera(819, 162, 1.58 + p * 0.22, 558, 262)
					: shot === 'hookIdentity'
						? camera(333, 259, 1.54 + p * 0.26, 480, 260)
						: shot === 'breath' || shot === 'signal'
							? camera(387 - retreat * 30, 302, 1.17 + p * 0.15, 430, 314)
							: shot === 'fiveSteps' && t >= at(3)
								? camera(337, 333, t < at(5) ? 1.7 : 1.24, 464, 297)
								: shot === 'brothers' && t >= at(5)
									? camera(316, 260, 1.83, 483, 252)
									: shot === 'aftermath'
										? camera(
												326,
												307 - recovery * 32,
												1.33 + p * 0.12,
												459,
												298,
											)
										: shot === 'slowTime' && t >= at(3)
											? camera(514, 263, 1.22 + p * 0.18, 480, 303)
											: shot === 'injury' && t >= at(2)
												? camera(248, 305, 1.62, 441, 292)
												: camera(491, 288, 1 + p * 0.048, 491, 288);
	const showThom =
		!palm &&
		!portrait &&
		!canopy &&
		shot !== 'collision' &&
		(!lookout || t >= at(4));
	const showTiger =
		!palm && !canopy && shot !== 'aftermath' && shot !== 'collision';
	const hands: InkFigureProps['hands'] =
		shot === 'fiveSteps' && t >= at(3)
			? [
					[-25, -113],
					[53, -77],
				]
			: shot === 'injury' || shot === 'aftermath'
				? [
						[-10, -119],
						[56, -83],
					]
				: null;
	return (
		<>
			<InkStage ink="#10170d" vignette={canopy ? 0.8 : 0.57}>
				<rect width={1024} height={576} fill="#273727" />
				<g transform={focus}>
					<Grove
						seconds={shot === 'slowTime' ? t * 0.16 : t * (1 - stillness * 0.8)}
						grade={
							opening || shot === 'silence' || shot === 'collision'
								? 'dark'
								: 'light'
						}
					/>
					{canopy ? (
						<>
							<path
								d="M-200-51Q207 48 392 144T1121 198L1184 235Q856 258 466 169Q141 128-200 173Z"
								fill="#202e22"
								opacity={0.75}
							/>
							<path
								d="M-120 94Q274 81 478 151L651 183M552 161Q765 137 888 52L922-13"
								fill="none"
								stroke="#5d5838"
								strokeWidth={6}
								opacity={0.61}
							/>
						</>
					) : null}
					{(shot === 'wake' && t >= at(2) && t < at(4)) ||
					lookout ||
					(shot === 'hookPursuit' && !portrait) ? (
						<>
							<InkFigure
								x={792}
								y={266}
								scale={0.52}
								facing={-1}
								seconds={t}
								look={cast.nhac}
								pose="stand"
								mood="alarm"
								hands={null}
								silhouette={null}
							/>
							<InkFigure
								x={857}
								y={267}
								scale={0.48}
								facing={-1}
								seconds={t + 0.42}
								look={cast.lu}
								pose="stand"
								mood="strained"
								hands={null}
								silhouette={null}
							/>
						</>
					) : null}
					{showThom ? (
						<InkFigure
							x={thomX}
							y={432}
							scale={1.02}
							facing={1}
							seconds={t}
							look={cast.thom}
							pose={{
								kind: 'crouch',
								depth:
									shot === 'hookIdentity'
										? 0.24
										: shot === 'aftermath'
											? 0.65 * (1 - recovery)
											: shot === 'wake'
												? 0.95
												: 0.53 + loss * 0.37,
							}}
							mood={
								shot === 'brothers' && t >= at(6)
									? 'grin'
									: shot === 'hookIdentity' && t >= at(3)
										? 'calm'
										: 'strained'
							}
							hands={hands}
							silhouette={null}
						/>
					) : null}
					{showTiger ? (
						<TigerIllustration
							x={
								portrait
									? 678
									: 720 - (shot === 'slowTime' ? 96 + p * 4 : jump * 96)
							}
							y={portrait ? 255 : 421 - jump * 73}
							scale={portrait ? 1.69 : 1.04 + jump * 0.05}
							facing="left"
							seconds={shot === 'slowTime' ? t * 0.16 : t}
							pose={
								portrait
									? 'portrait'
									: airborne && jump > 0.025
										? 'spring'
										: 'crouch'
							}
							light={shot === 'slowTime' ? 0.17 : 0.47}
							iris="#dcab59"
							silhouette={null}
						/>
					) : null}
					{shot === 'slowTime' ? (
						<>
							<path
								d="M406 287Q500 203 637 227M395 319Q509 245 766 224"
								fill="none"
								stroke="#a3d2ad"
								strokeWidth={1.4}
								opacity={ease(t, at(1), at(2)) * 0.42}
							/>
							<path
								d="M4-8Q-5-17-20-5L-35 22Q-13 15 6 15L29-5Q24-15 4-8Z"
								transform={`translate(${562 - t * 2.2} ${171 + t * 6}) rotate(${t * 8})`}
								fill="#dfb375"
								stroke="#4e472b"
								strokeWidth={2}
							/>
						</>
					) : null}
					{palm ? (
						<Palm
							seconds={t}
							lab={t >= at(2) && t < at(3)}
							brace={ease(t, at(3), at(4)) * 0.52}
						/>
					) : null}
					{shot === 'brothers' && t < at(2)
						? Array.from({length: 9}, (_, i) => {
								const flight = ease(
									t,
									at(0) + i * 0.08,
									at(0) + 2.6 + i * 0.08,
								);
								return (
									<path
										key={i}
										d={`M-12 3Q-8 ${-6 + Math.sin(t * 19 + i) * 8} 0 1Q6 ${-4 + Math.sin(t * 19 + i) * 8} 12 1`}
										fill="none"
										stroke="#223025"
										strokeWidth={2.35}
										transform={`translate(${655 + flight * (255 + i * 13) + ((i * 16) % 49)} ${259 - flight * (279 - i * 10) + ((i * 7) % 61)})`}
									/>
								);
							})
						: null}
					{shot === 'collision' ? (
						<>
							<ellipse
								cx={490}
								cy={378}
								rx={444}
								ry={195}
								fill="#d7b37a"
								opacity={gust * 0.24}
							/>
							<path
								d="M32 340Q171 280 322 309L452 334L399 350L218 360L79 377ZM975 286Q809 248 664 301L557 345L638 345L829 356L1008 371Z"
								fill="#263024"
								opacity={gust * 0.86}
							/>
							<path
								d="M461-65Q492 113 464 268L456 381L505 554H395L398 398Q431 227 404 185L345-45Z"
								fill="#17251b"
							/>
						</>
					) : null}
					<Fronds
						seconds={shot === 'slowTime' ? t * 0.14 : t}
						gust={gust}
						high={lookout || (portrait && shot !== 'hookPursuit')}
					/>
					{gust > 0
						? Array.from({length: 22}, (_, i) => (
								<path
									key={i}
									d="M-10 2Q5-7 15-3Q7 1 0 6Z"
									transform={`translate(${430 + (i % 2 ? 1 : -1) * gust * ((i * 27) % 397)} ${280 + ((i * 19) % 187) - gust * 161}) rotate(${i * 83 + t * 55})`}
									fill={i % 4 ? '#b79a60' : '#293326'}
									opacity={gust * 0.9}
								/>
							))
						: null}
				</g>
				{shot === 'wake' && t < at(4) ? (
					<>
						<defs>
							<radialGradient id={`${id}-eye`} cx="58%" cy="42%" r="62%">
								<stop stopColor="#172218" stopOpacity="0" />
								<stop offset="1" stopColor="#0a140f" />
							</radialGradient>
						</defs>
						<rect
							width={1024}
							height={576}
							fill={`url(#${id}-eye)`}
							opacity={1 - ease(t, at(3), at(4)) * 0.65}
						/>
						<rect
							width={1024}
							height={576}
							fill="#111b14"
							opacity={1 - ease(t, 0.06, at(1) + 0.7)}
						/>
					</>
				) : null}
				{shot === 'silence' ? (
					<rect
						width={1024}
						height={576}
						fill="#16251c"
						opacity={stillness * 0.62}
					/>
				) : null}
			</InkStage>
			{shot === 'hookPursuit' ||
			(shot === 'wake' && t >= at(4) && t < at(6)) ? (
				<Place
					name="Tây Sơn · 1771"
					heading="MỘT GIÂY SAU"
					subheading="Rừng Tây Sơn · 1771"
				/>
			) : null}
			{shot === 'hookIdentity' && t > at(0) + 0.7 ? (
				<Place name="Hồ Thơm" heading="THÂN XÁC XA LẠ" subheading="Hồ Thơm" />
			) : null}
		</>
	);
};
