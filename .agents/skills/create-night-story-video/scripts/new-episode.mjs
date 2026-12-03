// Scaffold a new illustrated episode that starts on the right foot:
// 1024×576 @ 24 composition, shot list in story.ts (shot-plan can read it),
// shared episode kit from lib/ instead of a copied chapter, a CameraRig with
// built angles per set, figures that move their mouths on their lines, and a
// README with storyboard, series ledger, QA commands and an EMPTY YouTube
// release sheet (check-release fails until a person fills it). Writes only a
// new folder; refuses to touch an existing one.
//   node .agents/skills/create-night-story-video/scripts/new-episode.mjs --folder DenDau --comp NgonDenThuBa --slug den-dau --title "Ngọn Đèn Thứ Ba" --sets yard,road
import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {join, relative, resolve, sep} from 'node:path';
import {parseArgs} from 'node:util';
import {daSuQuan} from './da-su-quan.mjs';

const {values} = parseArgs({
	options: {
		help: {type: 'boolean'},
		root: {type: 'string', default: 'packages/example/src'},
		folder: {type: 'string'},
		comp: {type: 'string'},
		slug: {type: 'string'},
		title: {type: 'string'},
		sets: {type: 'string', default: 'yard'},
		series: {type: 'string', default: ''},
		profile: {type: 'string'},
	},
});
const usage =
	'Usage: node new-episode.mjs --folder <PascalCase> --comp <PascalCaseId> --slug <kebab-case> --title "<Tên tập>" [--sets yard,road] [--series "<Tên series>"] [--profile da-su-quan|default] [--root packages/example/src]';
if (values.help) {
	console.log(usage);
	process.exit(0);
}
const fail = (message) => {
	console.error(`${message}\n${usage}`);
	process.exit(2);
};
const {folder, comp, slug, title} = values;
if (!folder || !/^[A-Z][A-Za-z0-9]+$/.test(folder))
	fail('--folder phải PascalCase.');
if (!comp || !/^[A-Z][A-Za-z0-9]+$/.test(comp))
	fail('--comp phải PascalCase không dấu.');
if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))
	fail('--slug phải kebab-case.');
if (!title || title.length > 100)
	fail('--title bắt buộc, tối đa 100 ký tự (giới hạn YouTube).');
if (
	values.profile !== undefined &&
	!['default', daSuQuan.profile].includes(values.profile)
)
	fail('--profile phải là da-su-quan hoặc default.');
const series = values.series.trim();
const seriesName = series.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
const useDaSuQuan =
	values.profile === daSuQuan.profile ||
	(values.profile === undefined &&
		(['dã sử quán', 'tây sơn', 'tây sơn nam thiên nhất đế'].includes(
			seriesName,
		) ||
			(!series && /^(?:TaySon|DaSuQuan)/.test(folder))));
const sets = values.sets
	.split(',')
	.map((s) => s.trim())
	.filter(Boolean);
if (sets.length === 0 || sets.some((s) => !/^[a-z][a-zA-Z0-9]*$/.test(s)))
	fail('--sets là danh sách camelCase, ví dụ yard,road.');
const root = resolve(values.root);
const dir = join(root, folder);
if (existsSync(dir))
	fail(`${relative(process.cwd(), dir)} đã tồn tại; không ghi đè.`);
const Pascal = (s) => s[0].toUpperCase() + s.slice(1);
const q = (s) => JSON.stringify(s);

const files = {};
files['sound-plan.json'] =
	JSON.stringify(
		{
			schema: 1,
			episode: slug,
			budgetCredits: 1500,
			assets: {
				air: {
					kind: 'ambience',
					source: 'procedural',
					recipe: 'night-insects',
					durationSeconds: 20,
				},
			},
			cues: [
				{
					id: 'air',
					asset: 'air',
					at: {scene: sets[0]},
					until: {scene: sets[sets.length - 1], edge: 'end'},
					loop: true,
				},
			],
		},
		null,
		'\t',
	) + '\n';

files['story.ts'] =
	`import {createScript, narratedPacing} from '../lib/illustrated-story/episode';

export const fps = narratedPacing.fps;
export const slug = ${q(slug)};
export const title = ${q(title)};

// Bối cảnh của tập. Mỗi góc máy là "<bốiCảnh>.<góc>"; góc khớp với \`layouts\`
// trong tệp bối cảnh tương ứng.
export type SetName = ${sets.map(q).join(' | ')};
type Lens = \`\${SetName}.\${string}\`;

const {shot, beat, card} = createScript<Lens>(narratedPacing);

// Mỗi shot(): góc máy, mô tả hình (cỡ cảnh + góc + thay đổi hình), rồi các câu
// kể của góc đó. Chạy shot-plan.mjs trước khi vẽ. Thay toàn bộ câu [NHÁP].
export const story = {
	title: card('Thẻ tựa', 5),
${sets
	.map(
		(set) => `	${set}: beat('${Pascal(set)} · [NHÁP]', [
		shot(
			'${set}.wide',
			'Toàn xác lập: [NHÁP] nơi chốn và ai đang ở đó.',
			'[NHÁP] Câu kể mở bối cảnh ${set}.',
		),
		shot(
			'${set}.low',
			'Trung thấp nhìn lên: [NHÁP] nhân vật chính bước tới, ngẩng đầu.',
			'[NHÁP] Câu thoại của nhân vật chính.',
		),
		shot(
			'${set}.over',
			'Cận qua vai người nghe: [NHÁP] phản ứng của người đối diện.',
			'[NHÁP] Câu đáp lại.',
		),
		shot(
			'${set}.insert',
			'Đặc tả: [NHÁP] vật đổi trạng thái (không lặp mô-típ tập trước).',
			'[NHÁP] Câu kể chốt nhịp.',
		),
	]),`,
	)
	.join('\n')}
	end: card('Thẻ kết', 6),
};

export type StoryId = keyof typeof story;
`;

files['timeline.ts'] = `import type {z} from 'zod';
import {createTimeline, type Scene as EpisodeScene} from '../lib/illustrated-story/episode';
import {fps, story, type StoryId} from './story';

export const {sceneIds, frameAt, narrationSchema, draftScenes, draftDuration, cueFrame} =
	createTimeline(story, fps);
export type Scene = EpisodeScene<StoryId>;
export type Narration = z.infer<typeof narrationSchema>;
`;

files['art.tsx'] =
	`import type {FigureLook} from '../lib/illustrated-story/InkFigure';
import {useShotClock} from '../lib/illustrated-story/episode';
import {fps, story} from './story';
import type {Scene} from './timeline';

export const ivory = '#efe2c2';
export const ink = '#17130f';
export const serif = 'Cambria, "Times New Roman", serif';
export const sans = '"Segoe UI", Arial, sans-serif';

// Một bộ nhận diện cho mỗi nhân vật; giữ nguyên ở cận và toàn.
export const cast = {
	lead: {
		coat: '#6d5a44',
		trim: '#b88a55',
		skin: '#c98d62',
		shade: '#9f6a48',
		hair: 'knot',
		garment: 'tunic',
		build: 1,
		mark: 'none',
	},
	other: {
		coat: '#45503f',
		trim: '#8f9a74',
		skin: '#b98262',
		shade: '#8c5e44',
		hair: 'shaved',
		garment: 'robe',
		build: 1.12,
		mark: 'beard',
	},
} as const satisfies Record<string, FigureLook>;

export const useClock = (scene: Scene) =>
	useShotClock(scene, story[scene.id], fps);
export type ViewProps = {scene: Scene; clock: ReturnType<typeof useClock>};
`;

for (const set of sets)
	files[`${Pascal(set)}.tsx`] =
		`import {CameraRig, DepthLayer} from '../lib/illustrated-story/CameraRig';
import {
	InkFigure,
	neutralActing,
	type FigureLook,
} from '../lib/illustrated-story/InkFigure';
import {InkStage} from '../lib/illustrated-story/InkStage';
import {LanternGlow} from '../lib/illustrated-story/LanternGlow';
import {
	blinkAt,
	breath,
	keys,
	lag,
	speechWindows,
	talkSynced,
	type MouthKey,
	type Speech,
} from '../lib/illustrated-story/motion';
import {cast, type ViewProps} from './art';

// Mỗi góc được DỰNG bằng bố cục (references/cinematic-craft.md §2b), không
// chỉ đặt tên: đường chân trời, ai gần ai xa, cỡ, cắt ở đâu, có tiền cảnh gì.
// Không xếp người thành hàng ngang cùng cỡ.
type Place = {
	x: number;
	/** Bàn chân trong khung 1024×576; > 576 nghĩa là cắt ngoài khung dưới. */
	feet: number;
	scale: number;
	facing: 1 | -1;
	/** Màu bóng khi là khối tiền cảnh (qua vai), null nếu vẽ đủ. */
	silhouette: string | null;
};
type Layout = {
	horizon: number;
	lead: Place | null;
	other: Place | null;
	foreground: 'ground' | 'none';
	prop: boolean;
};
const layouts: Record<string, Layout> = {
	// Toàn xác lập: đường chéo sâu, người gần lớn bên trái, người xa nhỏ bên phải.
	wide: {
		horizon: 250,
		lead: {x: 330, feet: 530, scale: 0.78, facing: 1, silhouette: null},
		other: {x: 700, feet: 395, scale: 0.48, facing: -1, silhouette: null},
		foreground: 'none',
		prop: false,
	},
	// Thấp nhìn lên: chân trời sát đáy, trời chiếm nền, cắt ở hông, đầu ~1/3 trên.
	low: {
		horizon: 520,
		lead: {x: 520, feet: 700, scale: 1.7, facing: 1, silhouette: null},
		other: null,
		foreground: 'ground',
		prop: false,
	},
	// Qua vai: người nghe là khối tối lớn ở mép trái (tiền cảnh), người nói 1/3 phải.
	over: {
		horizon: 300,
		lead: {x: 170, feet: 820, scale: 1.9, facing: 1, silhouette: '#0e0c0a'},
		other: {x: 690, feet: 560, scale: 1, facing: -1, silhouette: null},
		foreground: 'none',
		prop: false,
	},
	// Đặc tả: một vật đổi trạng thái; không có người.
	insert: {horizon: 360, lead: null, other: null, foreground: 'none', prop: true},
};

const Actor = ({
	place,
	look,
	t,
	seed,
	speech,
	mouth,
	tilt,
}: {
	place: Place;
	look: FigureLook;
	t: number;
	seed: number;
	speech: Speech[];
	/** Khẩu hình theo âm tiết từ night-audio (narration.json); undefined khi nháp. */
	mouth: readonly MouthKey[] | undefined;
	tilt: number;
}) => (
	<InkFigure
		x={place.x}
		y={place.feet}
		scale={place.scale}
		facing={place.facing}
		seconds={t}
		look={look}
		pose="stand"
		mood="calm"
		hands={null}
		silhouette={place.silhouette}
		acting={{
			...neutralActing,
			mouth: place.silhouette ? 0 : talkSynced(t, mouth, speech, seed),
			headTilt: tilt,
			breath: 1 + 0.25 * breath(t, seed),
			blink: blinkAt(t, seed),
		}}
	/>
);

export const ${Pascal(set)} = ({scene, clock}: ViewProps) => {
	const layout = layouts[clock.view] ?? layouts.wide;
	const {t, s} = clock;
	// Đẩy máy chậm trong mỗi góc (~4 %), kết thúc mềm.
	const zoom = keys(s, [
		[0, 1, 'inOut'],
		[6, 1.04],
	]);
	const camera = {x: 512, y: 288, zoom, roll: 0};
	const cues = scene.captions.map((_, i) => i);
	// Ai nói câu nào: sửa theo kịch bản. Ở đây câu 1 là của nhân vật chính, câu 2 của người kia.
	const leadSpeech = speechWindows(scene.captions, cues.filter((i) => i === 1));
	const otherSpeech = speechWindows(scene.captions, cues.filter((i) => i === 2));
	// Khóa người nói trong audio-plan.json (một giọng đọc cả tập: 'narrator').
	const voices = {lead: 'narrator', other: 'narrator'};
	// Người nghe phản ứng sau câu: nghiêng đầu trễ 0,1 s rồi trở lại.
	const react = lag(s, [[0, 0], [0.9, 4, 'out'], [1.8, 0]], 0.1);
	const flame = keys(s, [
		[0, 1, 'hold'],
		[1.2, 1, 'snap'],
		[2, 0.25, 'out'],
	]);
	return (
		<InkStage ink="#14110e" vignette={0.6}>
			<CameraRig camera={camera}>
				<DepthLayer depth={0.12}>
					<rect width={1024} height={576} fill="#2c3540" />
					<circle cx={790} cy={Math.min(150, layout.horizon - 140)} r={34} fill="#e8ddb8" opacity={0.85} />
				</DepthLayer>
				<DepthLayer depth={0.5}>
					<path
						d={\`M0 \${layout.horizon} Q512 \${layout.horizon - 26} 1024 \${layout.horizon} V576 H0Z\`}
						fill="#3a3a30"
					/>
				</DepthLayer>
				<DepthLayer depth={1}>
					{layout.other ? (
						<Actor place={layout.other} look={cast.other} t={t} seed={2} speech={otherSpeech} mouth={scene.mouth?.[voices.other]} tilt={react} />
					) : null}
					{layout.prop ? (
						<>
							<rect x={300} y={372} width={424} height={30} rx={4} fill="#4a3a2a" stroke="#1a140f" strokeWidth={4} />
							<LanternGlow x={512} y={372} scale={3.2} seconds={t} intensity={flame} seed={7} variant="oil" />
						</>
					) : null}
				</DepthLayer>
				{layout.lead ? (
					<DepthLayer depth={layout.lead.silhouette ? 1.3 : 1}>
						<Actor place={layout.lead} look={cast.lead} t={t} seed={1} speech={leadSpeech} mouth={scene.mouth?.[voices.lead]} tilt={0} />
					</DepthLayer>
				) : null}
				{layout.foreground === 'ground' ? (
					<DepthLayer depth={1.6}>
						<path d="M0 576 V520 Q160 486 300 528 T640 516 T1024 530 V576Z" fill="#0d0b09" />
					</DepthLayer>
				) : null}
			</CameraRig>
		</InkStage>
	);
};
`;

files['Cards.tsx'] = `import {AbsoluteFill, interpolate} from 'remotion';
import {InkStage} from '../lib/illustrated-story/InkStage';
import {ivory, sans, serif, type ViewProps} from './art';
import {title} from './story';

// Chữ HTML theo px của khung 576p; xuất 1080p bằng --scale=1.875.
export const Cards = ({scene, clock}: ViewProps) => {
	const appear = interpolate(clock.t, [0.3, 1.4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const ending = scene.id === 'end';
	return (
		<AbsoluteFill>
			<InkStage ink="#0f0d0b" vignette={0.7}>
				<rect width={1024} height={576} fill="#1d1915" />
			</InkStage>
			<div style={{position: 'absolute', inset: '0 80px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: ivory, opacity: appear, textAlign: 'center'}}>
				<div style={{font: \`600 13px/1.6 \${sans}\`, letterSpacing: 4, color: '#c79a62'}}>
					${q((series || (useDaSuQuan ? 'Dã Sử Quán' : 'SERIES')).toUpperCase())} · TRUYỆN HƯ CẤU
				</div>
				<div style={{font: \`600 54px/1.15 \${serif}\`, marginTop: 18}}>
					{ending ? 'Hết' : title}
				</div>
			</div>${
				useDaSuQuan
					? `
			<div style={{position: 'absolute', left: 80, right: 80, bottom: 42, color: ivory, opacity: appear, font: \`500 16px/1.4 \${sans}\`}}>
				${daSuQuan.credit}
			</div>`
					: ''
			}
		</AbsoluteFill>
	);
};
`;

files['Film.tsx'] = `import {Audio} from '@remotion/media';
import {TransitionSeries} from '@remotion/transitions';
import {AbsoluteFill, Sequence, staticFile, Track} from 'remotion';
import {CastMotion} from '../lib/illustrated-story/CastMotion';
import {StoryCaptionTrack} from '../lib/illustrated-story/StoryCaptionTrack';
import {useClock} from './art';
import {Cards} from './Cards';
${sets.map((set) => `import {${Pascal(set)}} from './${Pascal(set)}';`).join('\n')}
import {slug, story} from './story';
import {draftScenes, type Narration, type Scene} from './timeline';

export type FilmProps = {
	showCaptions: boolean;
	playNarration: boolean;
	narration: Narration | null;
};

const sets = {${sets.map((set) => `${set}: ${Pascal(set)}`).join(', ')}};

const SceneVisual = ({scene}: {scene: Scene}) => {
	const clock = useClock(scene);
	const Visual = clock.set in sets ? sets[clock.set as keyof typeof sets] : Cards;
	return <Visual scene={scene} clock={clock} />;
};

export const Film = ({showCaptions, playNarration, narration}: FilmProps) => {
	const scenes = narration?.scenes ?? draftScenes;
	return (
		<AbsoluteFill style={{background: '#16130f', overflow: 'hidden'}}>
			<CastMotion.Provider value="grounded">
				<TransitionSeries name="Hình">
					{scenes.map((scene) => (
						<TransitionSeries.Sequence key={scene.id} name={story[scene.id].name} durationInFrames={scene.durationFrames}>
							<SceneVisual scene={scene} />
						</TransitionSeries.Sequence>
					))}
				</TransitionSeries>
			</CastMotion.Provider>
			{showCaptions && (
				<Track name="Phụ đề">
					{scenes
						.filter(({captions}) => captions.length)
						.map(({id, fromFrame, durationFrames, captions}) => (
							<Sequence key={id} name={story[id].name} from={fromFrame} durationInFrames={durationFrames}>
								<StoryCaptionTrack name="Lời kể" captions={captions} />
							</Sequence>
						))}
				</Track>
			)}
			{playNarration && narration && (
				<Track name="Lời kể">
					{scenes.map(
						({id, fromFrame, voice}) =>
							voice && (
								<Audio key={id} name={\`Giọng kể · \${story[id].name}\`} src={staticFile(\`\${slug}/\${voice.file}\`)} from={fromFrame + voice.from} durationInFrames={voice.frames} volume={0.88} />
							),
					)}
				</Track>
			)}
		</AbsoluteFill>
	);
};
`;

files['entry.tsx'] =
	`import {Composition, getStaticFiles, registerRoot, staticFile} from 'remotion';
import {z} from 'zod';
import {Film} from './Film';
import {fps, slug} from './story';
import {draftDuration, narrationSchema} from './timeline';

const schema = z.object({
	showCaptions: z.boolean(),
	playNarration: z.boolean(),
	narration: narrationSchema.nullable(),
});

// Khung thiết kế 1024×576 cho cả SVG và chữ HTML. Bản 1080p: --scale=1.875.
// Đừng đổi width/height lên 1920×1080 (chữ 576p sẽ nhỏ và lệch).
const Root = () => (
	<Composition
		id=${q(comp)}
		component={Film}
		width={1024}
		height={576}
		fps={fps}
		durationInFrames={draftDuration}
		schema={schema}
		defaultProps={{showCaptions: true, playNarration: true, narration: null}}
		calculateMetadata={async ({props, abortSignal}) => {
			const path = \`\${slug}/narration.json\`;
			if (props.narration || !getStaticFiles().some(({name}) => name === path))
				return {props};
			const response = await fetch(staticFile(path), {signal: abortSignal});
			if (!response.ok) throw new Error(\`narration.json: \${response.status}\`);
			const narration = narrationSchema.parse(await response.json());
			return {durationInFrames: narration.durationFrames, props: {...props, narration}};
		}}
	/>
);

registerRoot(Root);
`;

const rel = (p) => relative(process.cwd(), p).split(sep).join('/');
const src = rel(dir);
files['README.md'] = `# ${title}

${series ? `**${series}** · ` : ''}${useDaSuQuan ? `${daSuQuan.credit}.` : 'Truyện hư cấu.'} Composition \`${comp}\`, 1024×576 @ 24 fps; bản
1080p xuất bằng \`--scale=1.875\`. Khung do \`new-episode.mjs\` tạo; thay mọi chỗ
[NHÁP] và <…> trước khi giao.

## Brief

- Logline: <một câu>
- Thời lượng mục tiêu: <phút> · Giọng: <vùng miền, giới tính> · Phụ đề: có
- Đối tượng: <không dành cho trẻ em nếu có ma, chết chóc, bạo lực>

## Sổ cái series: tập này khác ở đâu (≥ 3 cột)

| Mâu thuẫn trung tâm | Cách thắng / kết cục | Đối thủ | Set chính | Mô-típ lặp |
| --- | --- | --- | --- | --- |
| <…> | <…> | <…> | <…> | <…> |

So với các tập trước: \`bun .agents/skills/create-night-story-video/scripts/series-check.mjs --prefix <TiềnTốSeries> --new ${folder}\`.

## Phân cảnh và góc máy

Nguồn duy nhất là \`shot(lens, picture, ...lines)\` trong [story.ts](story.ts). Mỗi
góc có cách dựng trong \`layouts\` của tệp bối cảnh (thấp, qua vai, đặc tả…).

## Diễn xuất

| Hành động | Tư thế chính (chuẩn bị → đỉnh → lắng) | Câu neo | Ease |
| --- | --- | --- | --- |
| <…> | <…> | <cảnh#câu> | <back/snap/out> |

Người nói dùng \`acting.mouth = talk(...)\` theo \`speechWindows\`; người nghe phản ứng sau câu 0,2–0,4 s.

## Quyết định tái dùng

| Nhu cầu | file#symbol đã đọc | Quyết định | Lý do |
| --- | --- | --- | --- |
| Khung tập | \`lib/illustrated-story/episode.ts#createScript\`, \`#createTimeline\`, \`#useShotClock\` | Dùng lại | Không chép khung từ tập trước |
| Máy quay, góc | \`lib/illustrated-story/CameraRig.tsx#CameraRig\` | Dùng lại | Đẩy máy, thị sai, góc dựng bằng bố cục |
| Nhân vật nói | \`lib/illustrated-story/InkFigure.tsx#InkFigure\` (\`acting\`), \`motion.ts#talk\` | Dùng lại | Miệng theo câu, nghiêng đầu, thở |

## Kiểm tra (G1–G13)

\`\`\`sh
bunx --no-install tsc -p packages/example/tsconfig.json --noEmit
bun .agents/skills/create-night-story-video/scripts/check-captions.mjs ${src}/story.ts
bun .agents/skills/create-night-story-video/scripts/shot-plan.mjs ${src}/story.ts
node .agents/skills/create-night-story-video/scripts/audit-skill.mjs --no-bench
bun .agents/skills/create-night-story-video/scripts/check-release.mjs ${src}/README.md --story ${src}/story.ts
node .agents/skills/create-night-story-video/scripts/check-loudness.mjs <bản xuất.mp4>
\`\`\`

Tạo thư mục \`out/${slug}/public\` từ gốc repo trước (để trống nếu chưa có
tài nguyên). Studio từ \`packages/example\`:
\`bunx --no-install remotion studio src/${folder}/entry.tsx --public-dir=../../out/${slug}/public --port=<cổng> --no-open\`

## Âm thanh (night-audio)

Engine dùng chung \`packages/night-audio\`. Lệnh miễn phí chạy thoải mái; lệnh
tính phí (\`sample\`, \`generate\`, \`sound-generate\`, \`qa --stt\`) chỉ chạy khi
người dùng cho phép đúng bước đó, kèm \`--confirm-spend\`.

\`\`\`sh
NA="bun --no-env-file packages/night-audio/src/cli.ts"
$NA from-story ${src}/story.ts --episode ${slug}   # audio-plan.json + night-audio.config.json; giọng/model mặc định lấy ELEVENLABS_VOICE_ID / ELEVENLABS_MODEL_ID trong .env gốc (thêm --voice <id> để đổi)
$NA estimate ${src}/audio-plan.json                                            # miễn phí
$NA sample ${src}/audio-plan.json --confirm-spend                              # tính phí: nghe mẫu
$NA approve ${src}/audio-plan.json --voice <key>                               # sau khi người dùng nghe
$NA generate ${src}/audio-plan.json --confirm-spend                            # tính phí
$NA build ${src}/audio-plan.json --out out/${slug}/public/${slug}              # narration.json, khẩu hình
$NA qa ${src}/audio-plan.json                                                  # miễn phí; thêm --stt --confirm-spend để soát đọc sai
$NA sound-estimate ${src}/sound-plan.json && $NA mix ${src}/sound-plan.json --narration out/${slug}/public/${slug}/narration.json
$NA master --narration out/${slug}/public/${slug}/narration.json             # −14 LUFS, ≤ −1 dBTP
\`\`\`

Cảnh đối thoại nhiều giọng: \`--speaker <khóa>=<voice id> --dialogue <cảnhId>\`
khi chạy \`from-story\`; khẩu hình mỗi nhân vật lấy \`scene.mouth[<khóa>]\`.

## Hồ sơ phát hành YouTube
${
	useDaSuQuan
		? `
${daSuQuan.marker}
`
		: ''
}
- **Đối tượng:** <…>
- **Giới hạn độ tuổi:** <…>
- **Công bố AI:** <Có/Không — lý do cho mục Sử dụng AI trong phần Thuộc tính của YouTube Studio, xét bản sẽ đăng>
- **Giọng đọc:** <nguồn, bản giọng đã duyệt, quyền sử dụng>${
	useDaSuQuan
		? `
- **Giọng kể AI:** <Có/Không — theo âm thanh của bản sẽ đăng>
- **Mô tả YouTube:** <lời giới thiệu tập và nhãn lịch sử giả tưởng; nếu Giọng kể AI là Có, thêm câu “${daSuQuan.voiceNotice}”>`
		: ''
}
- **Nhạc và hiệu ứng:** <…>
- **Font và hình:** <…>
- **Khác biệt với các tập trước:** <…>
- **Tiêu đề:** ${title}
- **Thumbnail:** <khung có thật, không máu/thương tích>
- **Nhãn giả tưởng:** <…>
- **Tự đánh giá quảng cáo:** Ngôn ngữ: <…>; Bạo lực: <…>; Người lớn: <…>; Gây sốc: <…>; Chủ đề nhạy cảm: <…>
- **Mốc cần xem lại:** <…>
${
	useDaSuQuan
		? `
Thẻ tựa/kết chỉ dùng dòng nhận diện Dã Sử Quán, không chèn thông tin giọng AI vào
hình. Khi có giọng AI trong bản đăng, ghi rõ trong **Mô tả YouTube**, kể cả khi
không thuộc trường hợp bắt buộc khai báo. Mô tả không thay mục **Sử dụng AI**:
đối chiếu [hướng dẫn YouTube hiện hành](https://support.google.com/youtube/answer/14328491?hl=vi)
và để người đăng xác nhận Có/Không trên YouTube Studio trước khi phát hành.
`
		: ''
}`;

mkdirSync(dir, {recursive: true});
for (const [name, content] of Object.entries(files))
	writeFileSync(join(dir, name), content);
console.log(`Đã tạo ${rel(dir)}: ${Object.keys(files).join(', ')}`);
console.log(
	'Tiếp: thay [NHÁP] trong story.ts, chạy shot-plan, rồi dựng animatic trong Studio.',
);
