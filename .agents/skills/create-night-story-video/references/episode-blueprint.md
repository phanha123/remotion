# Bản thiết kế một tập phim

Hợp đồng để dựng tập mới và dùng lại công cụ kiểm tra, component minh họa và
quy trình lời kể offline. Chọn các phần có sẵn từ [danh mục component](component-catalog.md);
không import entry, kịch bản hay timeline gắn với tập khác.

## Cây thư mục

Sinh bằng `node .agents/skills/create-night-story-video/scripts/new-episode.mjs`
(tạo `entry`, `story`, `timeline`, `art`, `Film`, `Cards`, một tệp mỗi bối cảnh
và `README`; âm thanh và `prepare-*` thêm khi có bản thu). Mỗi tập một thư mục
riêng; không import từ thư mục tập khác.

Với Dã Sử Quán, truyền `--profile da-su-quan` và `--series "<Tên series>"`.
Nếu không chỉ định profile, tên series “Dã Sử Quán”, “Tây Sơn” hoặc “Tây Sơn
Nam Thiên Nhất Đế” tự chọn mẫu này; khi bỏ `--series`, tiền tố thư mục `TaySon`
hoặc `DaSuQuan` cũng nhận diện được. `--profile default` giữ mẫu trung lập.
Mẫu này sinh chân thẻ nhận diện và các trường mô tả/khai báo AI trong README;
chỉ dùng khi tạo tập mới, không sửa tập đã giao.

```text
packages/example/src/<Series>/      # PascalCase theo series, ví dụ DenDau
├── entry.tsx            # registerRoot + Composition; nạp narration.json, sound.json nếu có
├── story.ts             # lời kể + danh sách góc máy (createScript từ lib)
├── timeline.ts          # createTimeline(story, fps) từ lib: schema bản thu, cảnh nháp, cueFrame
├── art.tsx              # dàn nhân vật (FigureLook), token màu/chữ, useClock = useShotClock
├── Film.tsx             # chỉ dàn dựng: map cảnh → component, phụ đề, lời kể, nhạc
├── <BốiCảnh>.tsx        # một component cảnh export cho mỗi bối cảnh, chọn khung theo scene.id
├── sound.ts             # buildAudio(scenes): nhạc nền, ve/không khí, hiệu ứng neo theo cue
├── prepare-narration.ts # chép bản thu đã duyệt từ cache sang public, không gọi API
├── prepare-audio.py     # tạo nhạc nền và hiệu ứng offline
└── README.md            # phân cảnh, quyết định tái dùng, QA, hồ sơ phát hành YouTube
out/<slug>/public/<slug>/   # ngoài Git: bed-*.mp3, fx-*.mp3, voice/<release>/, narration.json, sound.json
```

Một series có nhiều tập trong cùng thư mục thì thêm tiền tố cho tệp của tập;
đừng sửa tệp của tập đã giao.

## Vai trò từng tệp

| Tệp                    | Trách nhiệm                                                                                                                                                                                               |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entry.tsx`            | `Composition` 1024×576 @ 24; schema cho `showCaptions`, `playNarration`, `playSound`, `narration`, `soundReady`; `calculateMetadata` nạp `narration.json` (404 thì chạy bản nháp) và `sound.json`         |
| `story.ts`             | `beat(name, [shot(lens, picture, ...lines)])` ước lượng thời lượng theo tốc độ đọc và trả cả `shots`; `\|` để ngắt dòng; `card(name, giây)` cho thẻ im tiếng; export `fps`, cut, `sceneIds`, `spokenText` |
| `timeline.ts`          | `narrationSchema` kiểm thứ tự cảnh, chữ từng câu, tệp giọng và tổng thời lượng khớp `story.ts`; `draftScenes`, `cueFrame(scene, i)`, `sceneAt`                                                            |
| `art.tsx`              | `cast` (`FigureLook` mỗi nhân vật), font/màu, `useSceneClock(scene)`, `range`/`ease`, nhãn địa điểm, chữ biên tập                                                                                         |
| `Film.tsx`             | `Record<StoryId, ComponentType<SceneProps>>` ghép cảnh; `TransitionSeries`; `StoryCaptionTrack` và `Audio` lời kể theo cảnh; `Soundtrack` theo track. Không vẽ hình                                       |
| `Cards.tsx`            | Thẻ tựa/kết im tiếng. Mẫu Dã Sử Quán sinh dòng “Lịch sử giả tưởng · Sản phẩm sáng tạo của Dã Sử Quán” ở chân thẻ. Thông tin giọng AI thuộc mô tả YouTube, không đưa vào lớp chữ.                          |
| `<BốiCảnh>.tsx`        | Mỗi bối cảnh một component nhận `{scene}`, gọi `useSceneClock` một lần, chọn khung theo `scene.id`, phối primitive trong `InkStage`, lớp HTML đặt cạnh                                                    |
| `sound.ts`             | `buildAudio(scenes)` trả `music`, `fx`, không khí và `speaking` để giảm nhạc khi có lời; mốc neo bằng `cueFrame`                                                                                          |
| `prepare-narration.ts` | Đối chiếu fingerprint giọng, checksum, lời nguyên văn trong cache rồi xuất `narration.json`; `--dry-run` không ghi; không có đường gọi API                                                                |
| `prepare-audio.py`     | Python + FFmpeg tạo bed và hiệu ứng gốc; không dùng nhạc, hình của phim mẫu                                                                                                                               |
| `README.md`            | Phân cảnh, quyết định tái dùng, lệnh Studio, mốc QA, [hồ sơ phát hành YouTube](youtube-policy.md#6-hồ-sơ-phát-hành-đặt-trong-readme-của-tập)                                                              |

## Hợp đồng dữ liệu

- `Caption` (`@remotion/captions`): `{text, startMs, endMs, timestampMs: null,
confidence: null}`. Thời gian tính theo cảnh; `\n` trong `text` là ngắt dòng.
- Cut: `Record<id, {name, frames, captions, shots}>`. Thứ tự key là thứ tự
  dựng; cảnh không có câu nào là thẻ im tiếng. `beat()` trả về một cảnh có thời
  lượng ước lượng; `card()` trả về cảnh có số khung cố định, `captions: []`,
  `shots: []`.
- **Danh sách góc máy nằm trong `story.ts`** (mẫu đã chạy ở Chương 02–04):
  `shot(lens, picture, ...lines)` → `{lens, picture, first, last}` với `lens`
  dạng `"<bốiCảnh>.<tên>"` và `first`/`last` là chỉ số câu (0-based) trong cảnh.
  `picture` ghi **cỡ cảnh** (toàn/trung/cận/đặc tả), **góc** khi khác ngang tầm
  mắt (thấp, cao, qua vai, ngược, qua tiền cảnh, góc nhìn), và **thay đổi hình**
  (ai làm gì). Ví dụ: `'Cận thấp qua cán gậy: gã lý trưởng bước tới, bốn bóng
chặn cổng'`. `shot-plan.mjs` đọc đúng cấu trúc này (G11); cảnh đọc
  `scene.shots` để biết đang ở góc nào thay vì tự đặt mốc giờ.
- `narration.json`: `{fps, release, durationFrames, scenes: [{id, fromFrame,
durationFrames, captions, voice: {file, from, frames} | null}]}`. Schema trong
  `timeline.ts` từ chối bản thu lệch kịch bản, nên Studio không bao giờ phát
  giọng cũ với phụ đề mới.
- Tính điểm bắt đầu và tổng `durationInFrames` từ cùng danh sách cảnh dùng để
  dựng. Nếu thêm transition lấn khung, tính lại phần overlap.
- Các track (lời kể, nhạc, không khí, hiệu ứng) và phụ đề bật tắt độc lập. Kiểm
  thẻ im tiếng đúng nhịp, tiếng không bị cắt ngang, lời kể không bị nhạc lấn.

## Đồng hồ cảnh: khớp hình với giọng thật

- `useSceneClock(scene)` trả `t` (giây trong cảnh của bản đang phát), `len`,
  `p` (tiến độ 0–1) và `at(i)`: giây bắt đầu câu thứ `i` (0-based). Neo hành
  động vào `at(i)`, đừng viết số giây cứng, để hình tự khớp khi đổi từ bản
  nháp sang bản thu.
- `sound.ts` dùng cùng `cueFrame()`, nên hiệu ứng và hình đi cùng một mốc.
- Chuyển động phụ có tốc độ vật lý (hạt bụi, mây, nhịp thở) dùng giây thật `t`.
  `Sky`/`Tree` cũ đọc frame chỉnh cho 30 fps, nên kiểm tốc độ ở 24 fps.
- Sửa kịch bản xong, kiểm mọi chỉ số câu dùng trong `at(i)` còn tồn tại.
  `cueFrame` ném lỗi khi thiếu mốc, nên lỗi lộ ra ngay lúc mở Studio.

## Khung tập dùng chung: trạng thái hiện tại

Từ 24/11/2026 phần trung lập của khung tập nằm trong
[`lib/illustrated-story/episode.ts`](../../../../packages/example/src/lib/illustrated-story/episode.ts),
rút từ Chương 02–04:

| Export                                                                                                              | Thay cho bản chép trong tập                                      |
| ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `createScript<Lens>(pacing)` → `{shot, beat, card}`; `narratedPacing`                                               | `shot()`/`beat()`/`card()`, ngắt hai dòng, ước lượng nhịp đọc    |
| `createTimeline(story, fps)` → `narrationSchema`, `draftScenes`, `draftDuration`, `cueFrame`, `frameAt`, `sceneIds` | `timeline.ts` (schema bản thu chặt, timeline nháp)               |
| `useShotClock(scene, beat, fps)` → `{t, s, shot, set, view, at, q, p, go}`; `shotIndexAt`                           | `useSceneClock` tự viết; biết góc máy nào đang chiếu theo câu kể |

`new-episode.mjs` sinh tập dùng sẵn bộ này (cộng `CameraRig`, `motion.ts`,
`InkFigure.acting`). Bốn chương Tây Sơn giữ bản chép riêng và không đổi; không
chuyển chúng sang `lib/` nếu chưa được duyệt và chưa chạy hồi quy.

Animatic chưa có bản thu chỉ cần `story.ts`, `timeline.ts`, `Film.tsx` và các
cảnh. Đừng dựng đường lời kể trước khi thử nhịp.

## Bộ dựng cảnh dùng chung và cách nâng lên lib

**Không import từ thư mục của phim khác**, kể cả chương trước của cùng series.
Ngày 23/11/2026, bốn chương Tây Sơn import lẫn nhau thành chuỗi (Ch02 ← Ch01;
Ch03 ← Ch01, 02; Ch04 ← Ch01, 02, 03; 50 dòng). Khi đó sửa một cái lá ở Ch01
sẽ âm thầm đổi hình của ba chương đã giao, và không ai chạy hồi quy cho chúng.
`audit-skill` (G7) liệt kê mọi import chéo.

Các symbol bị dùng chéo nhiều nhất chính là bộ dựng cảnh chung của series:
`HandInsert` (11 lần), `Leaf`, `Trunk`, `Woods` (Ch01 `ForestSet`); `LensCrop`,
`Smoke`, `Bamboo`, `ThatchHall`, `Interior`, `Pelt`, `Stone` (Ch02 `Places`,
`Props`); `Valley` (Ch01 `Village`); `Daylight`, `WovenTray`, `Coin` (Ch03
`SetDress`); `PlateTitle` (Ch03 `art`). Cách xử lý:

1. Tập mới cần một khả năng như vậy: **đề xuất nâng lên** `lib/illustrated-story/`
   (hoặc một thư mục series dùng chung như `lib/tay-son-set/` nếu chỉ đúng một
   series) theo [cách xin duyệt](#thay-đổi-chạm-nhiều-phim-cách-xin-duyệt): liệt
   kê call site, chạy `render-keyframes` trước/sau với `--compare` cho mọi
   chương đang import, rồi đổi import của chúng sang `lib/`.
2. Chưa được duyệt: chép **phần nhỏ nhất cần dùng** vào thư mục tập mới, ghi
   nguồn và lý do trong bảng tái dùng. Chép tạm tốt hơn tạo phụ thuộc ngầm.
3. Khung tập lặp lại (`story`/`timeline`/clock) đã có trong
   `lib/illustrated-story/episode.ts`; tập mới không chép lại. `Film`,
   `sound`, `prepare-*` vẫn còn ở từng tập: tách tiếp khi có tập thứ hai dùng
   bộ khung mới.

## Độ phân giải và xuất bản

- Mặc định **1024×576 @ 24 fps** cho hệ tọa độ chung của SVG và lớp HTML.
  Nếu brief yêu cầu tỷ lệ khác (chẳng hạn 9:16 cho Shorts), dàn lại khung và
  vùng an toàn; `--scale` không đổi tỷ lệ, crop hay fps.
- Bản 1080p: render với `--scale=1.875` (1024 × 1,875 = 1920; 576 × 1,875 =
  1080). SVG và chữ HTML cùng phóng theo tỉ lệ, `fps` không thay đổi.
- Không sửa mỗi `width`/`height` lên 1920×1080 khi HTML còn định vị bằng px
  576p. Với composition vốn thiết kế cho 1920×1080, xuất 1080p ở `--scale=1`.
- Chỉ render MP4 khi người dùng yêu cầu. Từ `packages/example`:

```sh
bunx --no-install remotion render src/<Series>/entry.tsx <Comp> ../../out/<slug>/<Ten>.mp4 --public-dir=../../out/<slug>/public --scale=1.875
```

## Font và tài nguyên chữ

- Với lớp chữ mới, ưu tiên font đã duyệt lưu cục bộ, giấy phép OFL và đủ glyph
  tiếng Việt. Cặp mặc định đề xuất: **Be Vietnam Pro** cho phụ đề, **Noto Serif
  Display** cho tựa. Nạp một lần với `@remotion/fonts` + `staticFile()` theo
  [tài liệu repo](../../../../packages/docs/docs/fonts.mdx); chờ nạp xong khi render.
- Kiểm tại độ phân giải giao bằng chuỗi có đủ dấu, ví dụ “Nguyễn Huệ — đêm ấy,
  ngọn đèn thứ ba vẫn sáng”. Font hệ thống Windows (Segoe UI, Cambria,
  Bahnschrift) đang dùng ở các phim cũ: ghi vào hồ sơ phát hành là "cần kiểm
  giấy phép" nếu tập sẽ kiếm tiền. Không tự tải web font hoặc thay font trong phim cũ.

## Tài nguyên và Studio

- Mỗi tập có public dir riêng `out/<slug>/public`, tài nguyên nằm trong thư mục
  con `<slug>/` và gọi bằng `staticFile('<slug>/…')`. Nếu chưa có tài nguyên,
  tạo thư mục public rỗng trước khi truyền `--public-dir`; bản nháp không cần
  `narration.json`. Ghi nguồn, giấy phép và bản tài nguyên vào README (hồ sơ
  phát hành dùng lại thông tin này). Không phục vụ `.env` hay cache giọng từ
  public dir.
- Mở Studio từ `packages/example` với một cổng chưa dùng, rồi mở đúng URL CLI
  in ra; không dò cổng trước:

```sh
bunx --no-install remotion studio src/<Series>/entry.tsx --public-dir=../../out/<slug>/public --port=<cổng> --no-open
```

- Dùng browser/CLI đã có. Nếu thiếu dependency, bản build hoặc Chromium, báo
  điều kiện còn thiếu; không tự cài, tải hoặc build cả monorepo chỉ để mở Studio.

## Đặt tên

Thư mục series PascalCase (`DenDau`), slug tài nguyên kebab-case (`den-dau`),
id composition PascalCase không dấu (`NgonDenThuBa`), component cảnh theo
bối cảnh (`FerryLanding`), `name` của Sequence viết tiếng Việt để đọc trên
timeline Studio.

## Thay đổi chạm nhiều phim: cách xin duyệt

Thuộc nhóm này: sửa hoặc dời component trong `lib/` hay thư mục phim khác đang
được import; sửa `scripts/voiceover`; sửa entry, story hoặc README của phim
khác; tách module dùng chung. Trước khi làm, trình bày cho người dùng:

1. Tệp sẽ đổi và call site bị ảnh hưởng (dùng `find-components --usages`).
2. Vì sao không giải quyết được trong phạm vi tập mới.
3. Kế hoạch hồi quy: `render-keyframes` trước và sau cho từng phim bị ảnh
   hưởng, kèm `--compare`; khung đổi ngoài dự kiến phải bằng 0.
