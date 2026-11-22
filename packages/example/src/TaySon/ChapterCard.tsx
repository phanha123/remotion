import {useId, type FC} from 'react';
import {Interactive} from 'remotion';
import {InkStage} from '../lib/illustrated-story/InkStage';
import {copper, ease, ivory, sans, serif, useSceneClock} from './art';
import {Valley} from './KienMy';
import type {SceneProps} from './timeline';

const CardLettering = Interactive.create({
	layout: 'absolute-fill',
	Component: ({
		kicker,
		title,
		subtitle,
		seal,
	}: {
		kicker: string;
		title: string;
		subtitle: string;
		seal: string;
	}) => (
		<div
			style={{
				position: 'absolute',
				inset: '0 62px',
				display: 'grid',
				alignContent: 'center',
				justifyItems: 'center',
				color: ivory,
				textAlign: 'center',
				textShadow: '0 3px 13px #121c17',
			}}
		>
			<div
				style={{
					font: `620 11px/1.8 ${sans}`,
					letterSpacing: '0.23em',
					color: '#dfbd81',
					display: 'flex',
					alignItems: 'center',
					gap: 14,
				}}
			>
				<span style={{width: 44, height: 1, background: `${copper}a0`}} />
				{kicker}
				<span style={{width: 44, height: 1, background: `${copper}a0`}} />
			</div>
			<div
				style={{
					font: `600 73px/.99 ${serif}`,
					letterSpacing: -1.8,
					marginTop: 20,
				}}
			>
				{title}
			</div>
			<div
				style={{font: `500 41px/1.14 ${serif}`, marginTop: 9, color: '#eddbaf'}}
			>
				{subtitle}
			</div>
			<div
				style={{
					display: 'flex',
					gap: 12,
					alignItems: 'center',
					color: '#cfb27b',
					font: `620 11px/1.3 ${sans}`,
					letterSpacing: '0.18em',
					marginTop: 38,
				}}
			>
				<span
					style={{
						transform: 'rotate(45deg)',
						width: 5,
						height: 5,
						border: `1px solid ${copper}`,
					}}
				/>
				{seal}
				<span
					style={{
						transform: 'rotate(45deg)',
						width: 5,
						height: 5,
						border: `1px solid ${copper}`,
					}}
				/>
			</div>
		</div>
	),
	schema: {
		kicker: {type: 'string', default: '', description: 'Nhãn thể loại'},
		title: {type: 'string', default: '', description: 'Tiêu đề'},
		subtitle: {type: 'string', default: '', description: 'Dòng hai'},
		seal: {type: 'string', default: '', description: 'Nhãn chương'},
	},
});

export const ChapterCard: FC<SceneProps> = ({scene}) => {
	const id = useId();
	const {t, p, len} = useSceneClock(scene);
	const title = scene.id === 'title';
	const emerge = ease(t, 0.18, 0.95);
	return (
		<>
			<InkStage ink="#0e1817" vignette={0.71}>
				<title>
					{title
						? 'Chết Ở Tương Lai, Tỉnh Dậy Giữa Rừng Tây Sơn'
						: 'Hết chương một'}
				</title>
				<defs>
					<radialGradient id={`${id}-wash`} cx="50%" cy="48%" r="63%">
						<stop stopColor={title ? '#14221e' : '#2c2520'} stopOpacity=".92" />
						<stop offset=".55" stopColor="#19211c" stopOpacity=".78" />
						<stop offset="1" stopColor="#20251d" stopOpacity=".27" />
					</radialGradient>
					<linearGradient id={`${id}-rule`}>
						<stop stopColor="#66ae99" />
						<stop offset=".57" stopColor="#cca674" />
						<stop offset="1" stopColor="#a7724a" />
					</linearGradient>
				</defs>
				<g transform={`translate(${-p * 18} 0) scale(${1 + p * 0.039})`}>
					<Valley seconds={t} evening village={!title} />
				</g>
				<rect width={1024} height={576} fill={`url(#${id}-wash)`} />
				{title ? (
					<g
						transform={`translate(512 283) rotate(${-13 + p * 7})`}
						stroke={`url(#${id}-rule)`}
						fill="none"
					>
						<ellipse
							rx={333}
							ry={183}
							strokeDasharray="155 29 8 11 13 55"
							strokeWidth={1.1}
							opacity={0.49}
						/>
						<ellipse rx={317} ry={173} strokeDasharray="2 9" opacity={0.57} />
						<ellipse rx={299} ry={154} opacity={0.24} />
						<path d="M-355 0h32m646 0h31M0-196v32m0 332v29" opacity={0.61} />
						<circle
							r={6}
							cx={-282}
							cy={-98}
							fill="#99cbb6"
							stroke="none"
							opacity={0.67}
						/>
						<circle
							r={5}
							cx={274}
							cy={106}
							fill="#e2bb7e"
							stroke="none"
							opacity={0.72}
						/>
					</g>
				) : null}
				<path
					d="M63 90V59h31m835 0h32v31m0 394v32h-31m-835 0H63v-32"
					stroke="#d4ac70"
					opacity=".65"
					fill="none"
					strokeWidth="1.4"
				/>
				<path
					d="M112 59H910M113 516h798"
					stroke="#caad77"
					opacity=".22"
					strokeWidth="1"
				/>
			</InkStage>
			<div
				style={{
					position: 'absolute',
					inset: 0,
					opacity: emerge * (title ? 1 : 1 - ease(t, len - 0.8, len) * 0.88),
					transform: `translateY(${(1 - emerge) * 9}px)`,
				}}
			>
				{title ? (
					<CardLettering
						name="Tựa phim"
						kicker="TÂY SƠN  ·  LỊCH SỬ GIẢ TƯỞNG"
						title="Chết Ở Tương Lai"
						subtitle="Tỉnh Dậy Giữa Rừng Tây Sơn"
						seal="CHƯƠNG I  /  1771"
					/>
				) : (
					<CardLettering
						name="Thẻ kết"
						kicker="TÂY SƠN  ·  LỊCH SỬ GIẢ TƯỞNG"
						title="Hết chương một"
						subtitle="Đường về ấp Kiên Mỹ"
						seal="TÂY SƠN  /  QUY NHƠN"
					/>
				)}
			</div>
		</>
	);
};
