# Danh mục component cho phim minh họa

Đầu mối có thật trong `packages/example`, không phải danh sách cho phép import.
Luôn mở file và một call site để xác minh trước khi dùng. Trình dò
`scripts/find-components.mjs` đọc dòng **Từ khóa** của mỗi mục, nên viết từ
khóa bằng cách người làm phim gọi khả năng đó (tiếng Việt và tiếng Anh).

Các trường của một mục:

- **File:** **một** liên kết tới tệp, dấu `·`, rồi các symbol trong backtick;
  công cụ audit kiểm tra từng symbol còn tồn tại trong tệp đó. Trình dò chỉ gắn
  **Từ khóa** với symbol của liên kết đầu tiên, nên mỗi tệp một mục riêng.
- **Khung · thời gian:** hệ tọa độ (mặc định viewBox 1024×576) và nguồn thời
  gian: prop `seconds` (chuẩn), `useCurrentFrame()` hay không phụ thuộc frame.
- **Props**, **Asset**, **Dùng ở** (call site đang chạy, số phim), **Lưu ý**.

## Phim trong hệ thống

| Phim                       | Entry                                                                                 | Composition     | Khung          | Public dir                    | Vai trò                                                        |
| -------------------------- | ------------------------------------------------------------------------------------- | --------------- | -------------- | ----------------------------- | -------------------------------------------------------------- |
| Chết Ở Tương Lai           | [`TaySon/entry.tsx`](../../../../packages/example/src/TaySon/entry.tsx)               | `ChetOTuongLai` | 1024×576 @ 24  | `out/chet-o-tuong-lai/public` | Lịch sử giả tưởng Tây Sơn; bản dựng cục bộ, không gọi TTS.     |
| Dư một đốt xương           | [`DuMotDotXuong/entry.tsx`](../../../../packages/example/src/DuMotDotXuong/entry.tsx) | `DuMotDotXuong` | 1024×576 @ 24  | `out/du-mot-dot-xuong/assets` | Bản học phong cách dựng từ MP4 của người khác. **Không đăng.** |
| Nhân quả, Alex (đời trước) | `NhanQua/entry.tsx`, `Alex/motion-entry.tsx`                                          | nhiều           | 1920×1080 @ 30 | theo bản phát hành voiceover  | Nguồn của `Limb`, `Sky`, `Tree`. Không làm khuôn cho tập mới.  |

`TayKhongGietHo` và `TayKhongVoDa` đã bị người dùng xóa ngày 22/11/2026. Các
primitive từng dùng ở đó vẫn nằm trong `lib/`. Xem thêm bảng tái dùng và các
component cục bộ (không phải primitive chung) của
[`ChetOTuongLai`](../../../../packages/example/src/TaySon/README.md).

## Khung và nền

### InkStage — khung SVG vân mực, tối mép

- **File:** [`lib/illustrated-story/InkStage.tsx`](../../../../packages/example/src/lib/illustrated-story/InkStage.tsx) · `InkStage`, `InkStageProps`
- **Từ khóa:** vignette, tối mép, tối góc, vân mực, vân giấy, grain, nhiễu hạt, nền cảnh, khung cảnh, stage
- **Khung · thời gian:** viewBox 1024×576, phủ 100% cha · không phụ thuộc frame
- **Props:** `children` (lớp SVG), `ink` (màu mép), `vignette` 0–1
- **Asset:** không. Vân `feTurbulence` seed cố định, ID theo `useId()`.
- **Dùng ở:** `TaySon/Forest.tsx`, `TaySon/Laboratory.tsx`, `TaySon/ChapterCard.tsx` và các bối cảnh Tây Sơn · 1 phim.
- **Lưu ý:** chỉ nhận SVG; lớp HTML đặt cạnh, không đặt bên trong. Mỗi cảnh một
  `InkStage` vì filter tính lại mỗi khung.

### Sky, Tree — trời ngày/đêm/hoàng hôn, cây tròn đung đưa

- **File:** [`Alex/Nature.tsx`](../../../../packages/example/src/Alex/Nature.tsx) · `Sky`, `Tree`
- **Từ khóa:** bầu trời, bầu trời đêm, trời đêm, trăng, sao, mây, hoàng hôn, sky, moon, night, cây, tree
- **Khung · thời gian:** `Sky` vẽ hệ 1920×1080; `Tree` gốc ở chân · cả hai dùng `useCurrentFrame()` chỉnh cho 30 fps
- **Props:** `Sky`: `night`, `sunset`. `Tree`: `x`, `y`, `scale`, `phase`.
- **Dùng ở:** `NhanQua/Film.tsx`, `Alex/motion-entry.tsx`, `TaySon/KienMy.tsx` (`Sky`) · 3 phim
- **Lưu ý:** trong khung 1024×576 bọc `Sky` bằng `<g transform="scale(0.5333)">`.
  `Sky` luôn vẽ vài cánh chim bay, kể cả `night`: không hợp cảnh nửa đêm tĩnh
  lặng. Ở 24 fps chuyển động chậm hơn khoảng 20%, không theo đồng hồ lời kể.

## Nhân vật và cơ thể

### InkFigure — nhân vật 2D có pose, trang phục, biểu cảm

- **File:** [`lib/illustrated-story/InkFigure.tsx`](../../../../packages/example/src/lib/illustrated-story/InkFigure.tsx) · `InkFigure`, `InkFigureProps`, `FigureLook`
- **Từ khóa:** nhân vật, người, dáng, tư thế, đi bộ, chạy, ngồi xổm, gõ phím, biểu cảm, vỗ vai, character, figure, pose, walk, stride
- **Khung · thời gian:** neo ở chân (`x`, `y`), cao khoảng 300 đơn vị trước `scale` · `seconds`
- **Props:** `x`, `y`, `scale`, `facing` 1 | −1, `seconds`, `look: FigureLook`, `pose` (`'stand' | 'crouch' | 'walk' | 'open' | 'typing' | {kind: 'crouch', depth} | {kind: 'stride', distance, step, grade, run}`), `mood` (`calm | alarm | grin | strained`), `hands` (hai điểm cục bộ hoặc `null`), `silhouette` (màu hoặc `null`)
- **Dùng ở:** `TaySon/Forest.tsx`, `TaySon/Heritage.tsx`, `TaySon/KienMy.tsx`, `TaySon/Laboratory.tsx` · 1 phim.
- **Lưu ý:** tay dùng rig `Limb`. `FigureLook` là bộ nhận diện: giữ một bộ cho
  mỗi nhân vật trong `art.tsx`. Đặt tay chạm người/vật bằng `hands`, tính điểm
  chạm trong hệ cục bộ; hai nhân vật đứng sát phải dừng cách nhau, không cho
  thân lồng vào nhau.

### CastMotion — kiểu chuyển động của dàn nhân vật

- **File:** [`lib/illustrated-story/CastMotion.ts`](../../../../packages/example/src/lib/illustrated-story/CastMotion.ts) · `CastMotion`
- **Từ khóa:** kiểu dáng, trọng tâm, grounded, classic, dàn nhân vật, cast motion
- **Khung · thời gian:** React context `'classic' | 'grounded'`, mặc định `classic`
- **Dùng ở:** `InkFigure` và `TigerIllustration`; `TaySon/Film.tsx` bọc dàn diễn viên ở `grounded` · 1 phim.
- **Lưu ý:** ở `classic` cả hai tay vẽ sau áo, nên tay đưa ra trước ngực bị
  áo che; `grounded` vẽ tay gần trước áo. Thêm biến thể mới: thêm giá trị
  context, giữ mặc định.

### Limb — tay/chân hai đốt (IK)

- **File:** [`Alex/Limb.tsx`](../../../../packages/example/src/Alex/Limb.tsx) · `Limb`, `getLimbJoint`, `Point`
- **Từ khóa:** cánh tay, chân, khớp, tay chạm, cầm nắm, với tay, arm, limb, hand, inverse kinematics
- **Khung · thời gian:** tọa độ của SVG cha · không phụ thuộc frame (cảnh điều khiển điểm chạm)
- **Props:** `root`, `end`, `length`, `bend` (±1), `color`, `width`. `getLimbJoint(root, end, length, bend)` trả điểm khuỷu.
- **Dùng ở:** `InkFigure`, `NhanQua/Character.tsx`, `Alex/motion-entry.tsx` · 3 phim
- **Lưu ý:** `lib/` đang import ngược từ `Alex/` (nợ kỹ thuật bên dưới).

### TigerIllustration — hổ vằn chính diện hoặc nhìn ngang

- **File:** [`lib/illustrated-story/TigerIllustration.tsx`](../../../../packages/example/src/lib/illustrated-story/TigerIllustration.tsx) · `TigerIllustration`, `TigerIllustrationProps`
- **Từ khóa:** con hổ, hổ, thú dữ, mắt thú, vồ, rình, tiger, animal, predator
- **Khung · thời gian:** `portrait`: `x`, `y` là tâm mặt; pose ngang: điểm đất dưới thân · `seconds`
- **Props:** `x`, `y`, `scale`, `facing` (`'left' | 'right'`), `seconds`, `pose` (`portrait | crouch | spring | still`), `light` 0–1, `iris` (màu hoặc `null`), `silhouette` (màu hoặc `null`)
- **Dùng ở:** `TaySon/Forest.tsx` · 1 phim.
- **Lưu ý:** cảnh thú bị thương hoặc bị giết: cắt trước khoảnh khắc, dùng
  `silhouette` hoặc tiền cảnh che; không vẽ máu hay lột da
  ([chính sách](youtube-policy.md#24-động-vật)).
- **Lưu ý khung:** `portrait` vẽ một khối hình thang làm vai dưới mặt (đến
  khoảng `y + 167·scale`); đặt `y` sao cho khối đó ra khỏi mép dưới hoặc bị
  tiền cảnh che, nếu không sẽ đọc như "đầu đặt trên hộp". `spring` là thân
  duỗi gần ngang: nâng cả con hổ khỏi mặt đất (`y` nhỏ hơn đường đất, bóng
  đổ tách ra) và dùng góc thấp, nếu không cú vồ đọc như đang trượt.

## Đạo cụ và chi tiết

### LanternGlow — lửa đuốc, đĩa dầu và quầng sáng ấm

- **File:** [`lib/illustrated-story/LanternGlow.tsx`](../../../../packages/example/src/lib/illustrated-story/LanternGlow.tsx) · `LanternGlow`, `LanternGlowProps`
- **Từ khóa:** đuốc, đèn dầu, đĩa đèn, bấc đèn, đèn lồng, lửa, quầng sáng ấm, ánh lửa, torch, oil lamp, flame, lantern glow
- **Khung · thời gian:** SVG cha; neo `x`, `y` ở bấc, `scale` theo hệ cha · `seconds` tính từ cảnh.
- **Props:** `x`, `y`, `scale`, `seconds`, `intensity` (0–1), `seed`, `variant` (`'torch' | 'oil'`).
- **Asset:** không; `useId()` cho gradient, `noise2D` có seed cho ngọn lửa.
- **Dùng ở:** `TaySon/KienMy.tsx` (đĩa dầu trên bậu cửa) · 1 phim.
- **Lưu ý:** `intensity=0` chỉ tắt lửa, giữ đạo cụ. Component vẽ đuốc hoặc đĩa
  dầu, không vẽ tay cầm/giá đỡ hoặc vỏ đèn lồng. Phối vật đỡ trong cảnh, kiểm
  điểm tựa và lớp che; không phủ màu toàn khung để giả nguồn sáng.

### OrbitCore — quả cầu năng lượng và vòng trường

- **File:** [`lib/illustrated-story/OrbitCore.tsx`](../../../../packages/example/src/lib/illustrated-story/OrbitCore.tsx) · `OrbitCore`, `OrbitCoreProps`
- **Từ khóa:** quầng sáng, quả cầu, lõi năng lượng, vòng quỹ đạo, phát sáng, glow, halo, orb, core
- **Khung · thời gian:** tâm `x`, `y`, bán kính `radius` trong SVG cha · `seconds`
- **Props:** `x`, `y`, `radius`, `seconds`, `energy` 0–1, `palette` [quầng, thân, viền]
- **Dùng ở:** `TaySon/Laboratory.tsx`, `TaySon/TimeCrossing.tsx` · 1 phim.
- **Lưu ý:** khoa học viễn tưởng. Lửa đuốc và đĩa dầu dùng `LanternGlow`; đừng ép quả cầu làm nguồn sáng ấm.

### RolledBundle — bó cuộn, tấm da, gói vật liệu

- **File:** [`lib/illustrated-story/RolledBundle.tsx`](../../../../packages/example/src/lib/illustrated-story/RolledBundle.tsx) · `RolledBundle`, `RolledBundleProps`
- **Từ khóa:** đạo cụ cuộn, bó cuộn, cuộn da, gói hàng, đòn gánh, bundle, roll, prop
- **Khung · thời gian:** `x`, `y` là tâm; rộng khoảng 160 đơn vị trước `scale` · không phụ thuộc frame
- **Props:** `x`, `y`, `scale`, `angle` (độ), `material`, `wrap`, `pattern` (màu hoặc `null`)
- **Dùng ở:** `TaySon/KienMy.tsx` · 1 phim.
- **Lưu ý:** khi treo dưới đòn gánh, vẽ dây nối bó với đòn và giữ các điểm nắm
  theo cùng chuyển động.

## Chữ trên hình

### StorySubtitle — phụ đề nền đen cho khung 576p

- **File:** [`lib/illustrated-story/StorySubtitle.tsx`](../../../../packages/example/src/lib/illustrated-story/StorySubtitle.tsx) · `StorySubtitle`, `StorySubtitleProps`
- **Từ khóa:** phụ đề, chữ dưới màn hình, subtitle, caption, lời thoại
- **Khung · thời gian:** HTML, đáy cách 22 px, rộng tối đa 900 px, chữ 600 24/33 px · không phụ thuộc frame
- **Props:** `text` (dùng `\n` để ngắt; rỗng thì không vẽ), `align` (`'center'` hoặc `null`)
- **Dùng ở:** `StoryCaptionTrack`, nhánh chữ của `DuMotDotXuong/Film.tsx` · 2 phim
- **Lưu ý:** mục tiêu ≤ 55 ký tự/dòng, xem ảnh thật để phát hiện tự xuống
  dòng. Font hệ thống "Segoe UI" (nợ kỹ thuật).

### StoryCaptionTrack — lớp phụ đề chỉnh được theo cảnh

- **File:** [`lib/illustrated-story/StoryCaptionTrack.tsx`](../../../../packages/example/src/lib/illustrated-story/StoryCaptionTrack.tsx) · `StoryCaptionTrack`, `StoryCaptionTrackProps`
- **Từ khóa:** phụ đề, track phụ đề, caption track, subtitle track, chỉnh phụ đề trong Studio
- **Khung · thời gian:** `useCurrentFrame()` của Sequence cảnh; `startMs`/`endMs` tính theo cảnh, không theo toàn phim
- **Props:** `name`, `captions: Caption[]` (từ `@remotion/captions`)
- **Dùng ở:** `TaySon/Film.tsx` · 1 phim.
- **Lưu ý:** `Interactive.create` với `Interactive.captionsSchema`, nên sửa được trong Studio.

### InstrumentReadout — màn hình thiết bị trong cảnh

- **File:** [`lib/illustrated-story/InstrumentReadout.tsx`](../../../../packages/example/src/lib/illustrated-story/InstrumentReadout.tsx) · `InstrumentReadout`, `InstrumentReadoutProps`
- **Từ khóa:** bảng thông số, màn hình, đồng hồ đo, hologram, readout, screen, hud, instrument, thẻ thông tin, cảnh báo
- **Khung · thời gian:** HTML rộng theo cha; cao 148 px (`full`) hoặc 86–103 px (`compact`) · không phụ thuộc frame
- **Props:** `label`, `status`, `level` (`normal | warning | critical`), `value`, `numeric`, `detail` (hoặc `null`), `density`, `footer` (`{kind: 'action', text}` · `{kind: 'progress', amount}` · `null`), `visibility` 0–1
- **Dùng ở:** `TaySon/Laboratory.tsx` · 1 phim.
- **Lưu ý:** chỉ hiện chi tiết người xem cần đọc nhanh; câu thoại để ở phụ đề.

## Riêng phim mẫu (đọc để học, không import, không đăng)

### Opening — xương hiện từng đốt, số 28 → 29

- **File:** [`DuMotDotXuong/Opening.tsx`](../../../../packages/example/src/DuMotDotXuong/Opening.tsx) · `Opening`, `Bone`, `BoneLineup`, `BoneCount`
- **Từ khóa:** đếm xương, đếm vật, xương, lá chuối, khoanh đỏ, số đếm, counting, bones
- **Khung · thời gian:** 1024×576 · `useCurrentFrame()` với mốc cố định
- **Props:** `Opening`: `label`. Ba phần còn lại là local.
- **Lưu ý:** học cách "manh mối trước lời giải thích". Cảnh đếm mới phải có
  hình, lời và bố cục riêng (`CountingLineup` trong `lib/`), không chép đoạn mở.

### CaptionLayer — phụ đề của phim mẫu

- **File:** [`DuMotDotXuong/Film.tsx`](../../../../packages/example/src/DuMotDotXuong/Film.tsx) · `CaptionLayer`
- **Từ khóa:** phụ đề ảnh, cue mẫu
- **Lưu ý:** nhánh chữ đã tách thành `StorySubtitle`. Nhánh ảnh dùng PNG cue
  của mẫu, không dùng cho tập mới.

## Primitive từ package Remotion (đã có trong dependencies)

| Package · symbol                                                                  | Dùng khi                                                      | Lưu ý                                                  |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------ |
| `@remotion/transitions` · `TransitionSeries`, `fade`, `wipe`, `iris`, `clockWipe` | Ghép cảnh. Mặc định cắt thẳng; fade ngắn cho hồi tưởng/tựa    | Kiểm lại tổng thời lượng nếu transition lấn khung.     |
| `@remotion/noise` · `noise2D`, `noise3D`                                          | Chuyển động phụ hữu cơ tất định: lửa đèn, sương trôi, lá rung | Seed cố định theo instance                             |
| `@remotion/paths` · `evolvePath`, `interpolatePath`                               | Nét vẽ hiện dần (khoanh đỏ manh mối), biến hình đường viền    |                                                        |
| `@remotion/layout-utils` · `measureText`, `fitText`                               | Khớp tựa vào khung, đo độ dài dòng                            | Cần font đã nạp                                        |
| `@remotion/google-fonts` · `BeVietnamPro`, `NotoSerifDisplay`, `Lora`             | Font tiếng Việt tất định (đều có subset `vietnamese`)         | Tải mạng lúc render; `@remotion/fonts` cho tệp cục bộ  |
| `@remotion/motion-blur` · `Trail`, `CameraMotionBlur`                             | Cú vồ, vật bay nhanh                                          | Tốn render, dùng cục bộ                                |
| `@remotion/light-leaks` · `LightLeak`                                             | Chuyển sáng ấm, hồi tưởng                                     | Tiết chế; tránh phong cách VHS khi brief không yêu cầu |
| `@remotion/media` · `Audio`; `@remotion/captions` · `Caption`                     | Lời kể, nhạc, foley; kiểu dữ liệu phụ đề                      |                                                        |

## Đọc kết quả dò

- `export`/`default`: có khai báo xuất ở cấp module; vẫn kiểm side effect và
  hợp đồng. `local`: không import trực tiếp. `re-export`: lần về khai báo gốc;
  `registerRoot?` là dấu hiệu cần đọc file, không phải kết luận tự động.
- Viết `"tối mép"` để yêu cầu các từ cùng xuất hiện trong một trường tìm kiếm;
  đưa nhiều từ khóa riêng để dò rộng hơn. `--props` đọc kiểu nội bộ của file;
  `--usages` gợi ý vài nơi gọi theo tên, không phân giải alias/import.

## Không dùng nhầm

- `PaperTexture` ([`paper-texture.element.tsx`](../../../../packages/example/src/paper-texture.element.tsx)): tấm giấy trắng phủ cả khung, không phải tối mép.
- `MovingPillCaptions` ([`moving-pill-captions.element.tsx`](../../../../packages/example/src/moving-pill-captions.element.tsx)): phụ đề karaoke dạng viên, khác phong cách nền đen.
- `Grain` ([`Portfolio/components/Grain.tsx`](../../../../packages/example/src/Portfolio/components/Grain.tsx)): đổi seed mỗi khung và cố định hệ 1920.
- `Hud` ([`Portfolio/components/Hud.tsx`](../../../../packages/example/src/Portfolio/components/Hud.tsx)): HUD của reel giới thiệu, không phải màn hình trong truyện.

## Khoảng trống đã biết

Chưa có trong repo. Tạo trong `lib/illustrated-story/` khi một tập thật cần,
theo hợp đồng của skill; tên đề xuất theo khả năng:

- Truyện ma: gò mộ/bia (`GraveMound`, `Headstone`), đèn lồng có vỏ che (`LanternGlow`
  hiện có đĩa dầu và đuốc), sương nhiều lớp (`FogLayer`), mưa (`RainLayer`),
  mặt cắt huyệt (`PitSection`), cận mặt đổi trạng thái mắt/miệng
  (`FaceCloseup`), thẻ câu hỏi kết (`QuestionCard`), dãy đếm vật (`CountingLineup`),
  trời đêm không chim (`NightSky`).
- Tư liệu tham khảo cho mưa: `Landscape` cục bộ trong
  [`NhanQua/Film.tsx`](../../../../packages/example/src/NhanQua/Film.tsx) có
  biến thể `rain` (hệ 1920, `useCurrentFrame()` 30 fps). Đọc để học, không import.
- Nền rừng nhiều lớp, đồi, nhà tranh, cận tay/đạo cụ, nhãn địa điểm và bản đồ
  minh họa chưa có primitive dùng chung. Dựng cục bộ theo ngữ pháp điện ảnh.
- Hạ tầng chờ duyệt: khung tập dùng chung (`beat`/`useSceneClock`/`cueFrame`/
  schema lời kể vào `lib/`), thẻ tựa chung, font tiếng Việt cho lớp chữ dùng chung.

## Nợ kỹ thuật đã biết

- `InkFigure` import `../../Alex/Limb`: `lib/` phụ thuộc thư mục phim.
- `scripts/voiceover/elevenlabs.ts`, `publish-tay-son.ts`, `tay-son-timing.ts`
  import `TaySon/story.ts`, `TaySon/narration.ts` đã bị xóa: pipeline lời kể
  không chạy được cho đến khi được duyệt sửa.
- `Sky`, `Tree` dùng `useCurrentFrame()` chỉnh cho 30 fps, `Sky` ở hệ 1920.
- `StorySubtitle` và `InstrumentReadout` dựa vào font
  hệ thống Windows (Segoe UI, Bahnschrift): kiểm giấy phép trước khi
  kiếm tiền.
- `DuMotDotXuong/Film.tsx` có một `CanvasImage` trỏ `caption-17086.png` ở gốc
  public (thiếu thư mục `du-mot-dot-xuong/`) và phủ cả phim.

## Cập nhật danh mục

Chỉ thêm component đã import và kiểm tra trong một cảnh đang chạy. Điền đủ các
trường, viết **Từ khóa** theo cách gọi tự nhiên, ghi số phim đang dùng. Đổi
export hoặc vị trí thì sửa mục cũ, không để hai đường dẫn cho một
implementation. Timeline và asset riêng của một tập không phải primitive. Sau
khi sửa, chạy `node .agents/skills/create-night-story-video/scripts/audit-skill.mjs`.
