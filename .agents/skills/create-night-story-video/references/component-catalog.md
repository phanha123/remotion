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

Các chương Tây Sơn bên dưới là bản dựng cục bộ, không đi kèm skill. Đường dẫn
để tra khi có các bản dựng này; tập mới không cần chúng hay tài nguyên render
của chúng.

| Phim                               | Entry                                                                                 | Composition            | Khung                                              | Public dir                        | Vai trò                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------- |
| Dư một đốt xương                   | [`DuMotDotXuong/entry.tsx`](../../../../packages/example/src/DuMotDotXuong/entry.tsx) | `DuMotDotXuong`        | 1024×576 @ 24                                      | `out/du-mot-dot-xuong/assets`     | Bản học phong cách dựng từ MP4 của người khác. **Không đăng.**                           |
| Nhân quả, Alex (đời trước)         | `NhanQua/entry.tsx`, `Alex/motion-entry.tsx`                                          | nhiều                  | 1920×1080 @ 30                                     | theo bản phát hành voiceover      | Nguồn của `Limb`, `Sky`, `Tree`. Không làm khuôn cho tập mới.                            |
| Tây Sơn · Chương 01 (bản dựng mới) | `TaySonKhoiTruyen/entry.tsx`                                                          | `ChetOTuongLai`        | ⚠ 1920×1080 @ 24: chữ 576p bị nhỏ, cần về 1024×576 | `out/tay-son-khoi-truyen/public`  | Phòng lõi → Tây Sơn 1771; hình mới và lời kể đã duyệt, dựng offline.                     |
| Tây Sơn · Chương 02                | `TaySonDemKienMy/entry.tsx`                                                           | `DemDauKienMy`         | ⚠ 1920×1080 @ 24: chữ 576p bị nhỏ, cần về 1024×576 | `out/tay-son-dem-kien-my/public`  | Đường đồi → sân họ Hồ → ký ức suối đỏ; lời kể ElevenLabs đã đồng bộ, nhạc/foley offline. |
| Tây Sơn · Chương 03                | `TaySonLongKienMy/entry.tsx`                                                          | `LongCaApKienMy`       | 1024×576 @ 24                                      | `out/tay-son-long-kien-my/public` | Sân họ Hồ → ba chân kiềng → đèo An Khê; phụ đề khớp lời ElevenLabs, nhạc/Foley offline.  |
| Tây Sơn · Chương 04                | `TaySonChoAnKhe/entry.tsx`                                                            | `MotNgonTayBatTrauQuy` | 1024×576 @ 24                                      | `out/tay-son-cho-an-khe/public`   | Chợ ven sông Ba → sới vật → lò rèn; lời ElevenLabs khớp cue, nhạc và Foley offline.      |

Các bản dựng cũ `TayKhongGietHo`, `TayKhongVoDa` và `TaySon/entry.tsx` đã được gỡ. Bản Tây Sơn mới dùng entry riêng, không khôi phục các bản cũ.
Các primitive dùng chung vẫn nằm trong `lib/`; xem bài học còn áp dụng trong
[hồ sơ Tây Sơn](styles/tay-son.md).

Chương 02 dùng lại `InkStage`, `InkFigure`, `CastMotion`, `LanternGlow`, `RolledBundle`,
`TigerIllustration`, `OrbitCore`, `InstrumentReadout`, `StoryCaptionTrack` và nền đồi,
nét rừng của Chương 01. Nếu có bản dựng, tra mục «Quyết định tái dùng» trong
`TaySonDemKienMy/README.md`.

**Import chéo ghi nhận ở bản dựng cục bộ (23/11/2026, 50 dòng):** `HandInsert`,
`Leaf`, `Trunk`, `Woods`, `Foreleaf` (Ch01 `ForestSet`), `Valley` (Ch01
`Village`), `LensCrop`, `Smoke`, `Bamboo`, `ThatchHall`, `Interior`,
`Courtyard`, `Fence`, `GateFrame` (Ch02 `Places`), `Pelt`, `PeltMark`, `Stone`
(Ch02 `Props`), `Daylight`, `Haze`, `WovenTray`, `Coin`, `RackedPelt` (Ch03
`SetDress`), `PlateTitle` (Ch03 `art`). Đây là ứng viên nâng lên `lib/`, không
phải API để import tiếp. Tập mới theo
[bộ dựng cảnh dùng chung](episode-blueprint.md#bộ-dựng-cảnh-dùng-chung-và-cách-nâng-lên-lib);
`audit-skill` báo mọi import chéo còn lại.

## Khung và nền

### InkStage — khung SVG vân mực, tối mép

- **File:** [`lib/illustrated-story/InkStage.tsx`](../../../../packages/example/src/lib/illustrated-story/InkStage.tsx) · `InkStage`, `InkStageProps`
- **Từ khóa:** vignette, tối mép, tối góc, vân mực, vân giấy, grain, nhiễu hạt, nền cảnh, khung cảnh, stage
- **Khung · thời gian:** viewBox 1024×576, phủ 100% cha · không phụ thuộc frame
- **Props:** `children` (lớp SVG), `ink` (màu mép), `vignette` 0–1
- **Asset:** không. Vân `feTurbulence` seed cố định, ID theo `useId()`.
- **Dùng ở:** `TaySonKhoiTruyen/Laboratory.tsx`, `Forest.tsx`, `Cards.tsx` và các bộ cảnh khác của tập · 4 phim (Tây Sơn Ch01–04).
- **Lưu ý:** chỉ nhận SVG; lớp HTML đặt cạnh, không đặt bên trong. Mỗi cảnh một
  `InkStage` vì filter tính lại mỗi khung.

### Sky, Tree — trời ngày/đêm/hoàng hôn, cây tròn đung đưa

- **File:** [`Alex/Nature.tsx`](../../../../packages/example/src/Alex/Nature.tsx) · `Sky`, `Tree`
- **Từ khóa:** bầu trời, bầu trời đêm, trời đêm, trăng, sao, mây, hoàng hôn, sky, moon, night, cây, tree
- **Khung · thời gian:** `Sky` vẽ hệ 1920×1080; `Tree` gốc ở chân · cả hai dùng `useCurrentFrame()` chỉnh cho 30 fps
- **Props:** `Sky`: `night`, `sunset`. `Tree`: `x`, `y`, `scale`, `phase`.
- **Dùng ở:** `NhanQua/Film.tsx`, `Alex/motion-entry.tsx`; riêng `Sky` dùng thêm ở `TaySonKhoiTruyen/Village.tsx` · 3 phim
- **Lưu ý:** trong khung 1024×576 bọc `Sky` bằng `<g transform="scale(0.5333)">`.
  `Sky` luôn vẽ vài cánh chim bay, kể cả `night`: không hợp cảnh nửa đêm tĩnh
  lặng. Ở 24 fps chuyển động chậm hơn khoảng 20%, không theo đồng hồ lời kể.

## Khung tập, máy quay và diễn xuất

### createScript, createTimeline, useShotClock — khung tập dùng chung

- **File:** [`lib/illustrated-story/episode.ts`](../../../../packages/example/src/lib/illustrated-story/episode.ts) · `createScript`, `createTimeline`, `useShotClock`, `shotIndexAt`, `narratedPacing`, `spokenText`
- **Từ khóa:** khung tập, kịch bản, danh sách góc máy, shot list, beat, thẻ tựa, timeline, schema lời kể, narration.json, đồng hồ cảnh, góc đang chiếu, khớp lời kể, scene clock, episode skeleton
- **Khung · thời gian:** 24 fps mặc định (`narratedPacing`); thời gian câu tính theo cảnh
- **Props:** `createScript<Lens>(pacing)` → `{shot, beat, card}`; `createTimeline(story, fps)` → `{narrationSchema, draftScenes, draftDuration, cueFrame, frameAt, sceneIds}`; `useShotClock(scene, beat, fps)` → `{t, s, shot, set, view, at, q, p, go}`
- **Dùng ở:** khung do `new-episode.mjs` sinh · 0 phim đã giao (bốn chương Tây Sơn giữ bản chép riêng)
- **Lưu ý:** rút từ Chương 02–04. `view` là phần sau dấu chấm của `lens`, dùng
  để chọn bố cục góc máy trong tệp bối cảnh.

### CameraRig, DepthLayer — máy quay 2D có thị sai

- **File:** [`lib/illustrated-story/CameraRig.tsx`](../../../../packages/example/src/lib/illustrated-story/CameraRig.tsx) · `CameraRig`, `DepthLayer`, `projectPoint`, `restingCamera`
- **Từ khóa:** máy quay, camera, đẩy máy, push in, lia máy, pan, zoom, rung máy, nghiêng khung, thị sai, parallax, lớp sâu, tiền cảnh, depth layer
- **Khung · thời gian:** SVG 1024×576; `camera {x, y, zoom, roll}` nhận từ `keys()` · không tự đọc frame
- **Props:** `CameraRig`: `camera`, `children`. `DepthLayer`: `depth` (0 trời, 1 mặt phẳng chủ thể, > 1 tiền cảnh), `children`.
- **Dùng ở:** khung do `new-episode.mjs` sinh · 0 phim đã giao
- **Lưu ý:** đặt trong `InkStage`; góc thấp/qua vai vẫn phải dựng bằng bố cục
  ([§2b](cinematic-craft.md#2b-dựng-góc-máy-trong-tranh-2d-phẳng)), máy quay chỉ đẩy và lia.

### keys, lag, settle, talk — chuyển động và khẩu hình

- **File:** [`lib/illustrated-story/motion.ts`](../../../../packages/example/src/lib/illustrated-story/motion.ts) · `keys`, `lag`, `settle`, `breath`, `movingHold`, `talk`, `talkSynced`, `mouthAt`, `speechWindows`, `blinkAt`, `impactHold`, `easeCurve`
- **Từ khóa:** keyframe, tư thế chính, chuẩn bị, anticipation, vượt đà, lắng, follow through, trễ, overlap, thở, chớp mắt, khẩu hình, mấp máy miệng, lip sync, easing, chuyển động tự nhiên
- **Khung · thời gian:** hàm thuần, nhận giây của cảnh
- **Dùng ở:** khung do `new-episode.mjs` sinh · 0 phim đã giao
- **Lưu ý:** hướng dẫn ở [motion-acting](motion-acting.md). Không dùng `Math.sin` đều làm chuyển động chính.

## Nhân vật và cơ thể

### InkFigure — nhân vật 2D có pose, trang phục, biểu cảm

- **File:** [`lib/illustrated-story/InkFigure.tsx`](../../../../packages/example/src/lib/illustrated-story/InkFigure.tsx) · `InkFigure`, `InkFigureProps`, `FigureLook`, `FigureActing`, `neutralActing`
- **Từ khóa:** nhân vật, người, dáng, tư thế, đi bộ, chạy, ngồi xổm, gõ phím, biểu cảm, vỗ vai, khẩu hình, mấp máy miệng, nói, nghiêng đầu, ngả người, hướng mắt, character, figure, pose, walk, stride, lip sync, talking
- **Khung · thời gian:** neo ở chân (`x`, `y`), cao khoảng 300 đơn vị trước `scale` · `seconds`
- **Props:** `x`, `y`, `scale`, `facing` 1 | −1, `seconds`, `look: FigureLook`, `pose` (`'stand' | 'crouch' | 'walk' | 'open' | 'typing' | {kind: 'crouch', depth} | {kind: 'stride', distance, step, grade, run}`), `mood` (`calm | alarm | grin | strained`), `hands` (hai điểm cục bộ hoặc `null`), `silhouette` (màu hoặc `null`), `acting` (tùy chọn, `FigureActing | null`: `mouth` 0–1, `headTilt`, `lean`, `gaze` −1…1, `breath`, `blink`)
- **Tương thích:** `acting` thêm ngày 24/11/2026; không truyền thì hình giống hệt trước (hồi quy 0/64 khung ở bốn chương).
- **Dùng ở:** `TaySonKhoiTruyen/art.tsx#Actor` (các cảnh lab/rừng/làng/tư liệu) · 4 phim (Tây Sơn Ch01–04).
- **Lưu ý:** tay dùng rig `Limb`. `FigureLook` là bộ nhận diện: giữ một bộ cho
  mỗi nhân vật trong `art.tsx`. Đặt tay chạm người/vật bằng `hands`, tính điểm
  chạm trong hệ cục bộ; hai nhân vật đứng sát phải dừng cách nhau, không cho
  thân lồng vào nhau.

### CastMotion — kiểu chuyển động của dàn nhân vật

- **File:** [`lib/illustrated-story/CastMotion.ts`](../../../../packages/example/src/lib/illustrated-story/CastMotion.ts) · `CastMotion`
- **Từ khóa:** kiểu dáng, trọng tâm, grounded, classic, dàn nhân vật, cast motion
- **Khung · thời gian:** React context `'classic' | 'grounded'`, mặc định `classic`
- **Dùng ở:** `InkFigure`, `TigerIllustration`; `TaySonKhoiTruyen/Film.tsx` chọn `grounded` cho toàn tập.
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
- **Dùng ở:** `TaySonKhoiTruyen/Forest.tsx#ForestTiger` (tựa, rừng, ký ức) · 3 phim (Tây Sơn Ch01–03).
- **Lưu ý:** cảnh thú bị thương hoặc bị giết: cắt trước khoảnh khắc, dùng
  `silhouette` hoặc tiền cảnh che; không vẽ máu hay lột da
  ([chính sách](youtube-policy.md#24-động-vật)).
- **Lưu ý khung:** `portrait` vẽ một khối hình thang làm vai dưới mặt (đến
  khoảng `y + 167·scale`); đặt `y` sao cho khối đó ra khỏi mép dưới hoặc bị
  tiền cảnh che, nếu không sẽ đọc như "đầu đặt trên hộp". `spring` là thân
  duỗi gần ngang: nâng cả con hổ khỏi mặt đất (`y` nhỏ hơn đường đất, bóng
  đổ tách ra) và dùng góc thấp, nếu không cú vồ đọc như đang trượt.

## Ví dụ đạo cụ và bối cảnh cục bộ của Tây Sơn

Chỉ tra nếu có bản dựng. Các symbol dưới đây không phải API dùng chung và
không nằm trong danh sách kiểm bắt buộc của skill.

### Buffalo — trâu mộng nhìn ngang ở lối hàng muối

- **Tệp cục bộ:** `TaySonChoAnKhe/Buffalo.tsx` · `Buffalo`
- **Từ khóa:** trâu, trâu mộng, bóng trâu, vó, sừng, buffalo, running, kneel, silhouette
- **Khung · thời gian:** `x,y` là điểm đất; `scale`, `seconds` từ đồng hồ cảnh.
- **Props và asset:** `run`, `kneel` 0–1, `shadow` chọn bóng đặc; vẽ SVG nếp da, gạc, vó, bóng và lớp chai; không có asset ngoài.
- **Dùng ở:** `TaySonChoAnKhe/Market.tsx`, `Cards.tsx` · 1 phim. Là hình diễn dáng, không có rig tay người hoặc hướng dẫn thao tác với thú.

### AnKheSet — bộ cảnh cục bộ chợ và sới cát

- **Tệp cục bộ:** `TaySonChoAnKhe/AnKheSet.tsx` · `Riverside`, `Stall`, `Bystanders`, `Dust`, `FieldRope`, `Drum`, `EggBasket`, `Jar`, `Cashbox`, `CoinString`
- **Từ khóa:** chợ phiên, ven sông, sới vật, bến, lều bạt, đám đông, bụi cát, trống, rổ trứng, tráp gỗ, xâu tiền, market, riverbank, crowd, dust, drum, egg basket
- **Khung · thời gian:** 1024×576; đạo cụ có điểm neo `x,y`, nhiều instance khác `scale`; nhận `seconds` hoặc tiến độ cue để chuyển động.
- **Props và asset:** `Riverside.bank` chọn chợ/sới/nước; `Stall.cloth` chọn bạt; `Drum.hit` là lực đập hình; phối `Daylight`, `Haze`, `InkFigure`, `WovenTray`, `Coin` bằng SVG.
- **Dùng ở:** `TaySonChoAnKhe/Market.tsx`, `Arena.tsx`, `Forge.tsx`, `Cards.tsx` · 1 phim; chưa tách dùng chung. Xem mục «Quyết định tái dùng» trong `TaySonChoAnKhe/README.md`.

### SetDress — tài nguyên cục bộ cho Tây Sơn · Chương 03

- **Tệp cục bộ:** `TaySonLongKienMy/SetDress.tsx` · `Daylight`, `Haze`, `YardExterior`, `RackedPelt`, `Coin`, `Purse`, `Bowl`, `WovenTray`
- **Từ khóa:** sân họ Hồ ban ngày, sương sáng, daylight, haze, khung tre, da hổ treo, tiền đồng, túi tiền, chén, mẹt, woven tray, cured pelt, coin, purse
- **Khung · thời gian:** 1024×576, điểm `x,y` hoặc `at` trong SVG cha; `seconds`/`phase` nhận từ bộ cảnh.
- **Props và asset:** `tone`, `dawn` chọn màu; `RackedPelt` có `salt` 0–1; `Purse.at` là điểm nắm; `Bowl`/`WovenTray` neo tại miệng; hình SVG, không có asset mạng.
- **Dùng ở:** `TaySonLongKienMy/Yard.tsx`, `Morning.tsx`, `Hall.tsx`, `Pass.tsx` · 1 phim.
- **Lưu ý:** bộ cảnh cục bộ, phối lại `Pelt`, `Bamboo`, `ThatchHall` và `Leaf`; không thay primitive dùng chung. Xem mục «Quyết định tái dùng» trong `TaySonLongKienMy/README.md`.

## Đạo cụ và chi tiết dùng chung

### LanternGlow — lửa đuốc, đĩa dầu và quầng sáng ấm

- **File:** [`lib/illustrated-story/LanternGlow.tsx`](../../../../packages/example/src/lib/illustrated-story/LanternGlow.tsx) · `LanternGlow`, `LanternGlowProps`
- **Từ khóa:** đuốc, đèn dầu, đĩa đèn, bấc đèn, đèn lồng, lửa, quầng sáng ấm, ánh lửa, torch, oil lamp, flame, lantern glow
- **Khung · thời gian:** SVG cha; neo `x`, `y` ở bấc, `scale` theo hệ cha · `seconds` tính từ cảnh.
- **Props:** `x`, `y`, `scale`, `seconds`, `intensity` (0–1), `seed`, `variant` (`'torch' | 'oil'`).
- **Asset:** không; `useId()` cho gradient, `noise2D` có seed cho ngọn lửa.
- **Dùng ở:** `TaySonKhoiTruyen/Village.tsx` (đèn dầu thềm nhà và ký ức) · 4 phim (Tây Sơn Ch01–04).
- **Lưu ý:** `intensity=0` chỉ tắt lửa, giữ đạo cụ. Component vẽ đuốc hoặc đĩa
  dầu, không vẽ tay cầm/giá đỡ hoặc vỏ đèn lồng. Phối vật đỡ trong cảnh, kiểm
  điểm tựa và lớp che; không phủ màu toàn khung để giả nguồn sáng.

### OrbitCore — quả cầu năng lượng và vòng trường

- **File:** [`lib/illustrated-story/OrbitCore.tsx`](../../../../packages/example/src/lib/illustrated-story/OrbitCore.tsx) · `OrbitCore`, `OrbitCoreProps`
- **Từ khóa:** quầng sáng, quả cầu, lõi năng lượng, vòng quỹ đạo, phát sáng, glow, halo, orb, core
- **Khung · thời gian:** tâm `x`, `y`, bán kính `radius` trong SVG cha · `seconds`
- **Props:** `x`, `y`, `radius`, `seconds`, `energy` 0–1, `palette` [quầng, thân, viền]
- **Dùng ở:** `TaySonKhoiTruyen/Laboratory.tsx` (lõi, mặt kính, đổi cảnh) · 4 phim (Tây Sơn Ch01–04).
- **Lưu ý:** khoa học viễn tưởng. Lửa đuốc và đĩa dầu dùng `LanternGlow`; đừng ép quả cầu làm nguồn sáng ấm.

### RolledBundle — bó cuộn, tấm da, gói vật liệu

- **File:** [`lib/illustrated-story/RolledBundle.tsx`](../../../../packages/example/src/lib/illustrated-story/RolledBundle.tsx) · `RolledBundle`, `RolledBundleProps`
- **Từ khóa:** đạo cụ cuộn, bó cuộn, cuộn da, gói hàng, đòn gánh, bundle, roll, prop
- **Khung · thời gian:** `x`, `y` là tâm; rộng khoảng 160 đơn vị trước `scale` · không phụ thuộc frame
- **Props:** `x`, `y`, `scale`, `angle` (độ), `material`, `wrap`, `pattern` (màu hoặc `null`)
- **Dùng ở:** `TaySonKhoiTruyen/Village.tsx` (toàn sống núi và trung đòn gánh) · 4 phim (Tây Sơn Ch01–04).
- **Lưu ý:** khi treo dưới đòn gánh, vẽ dây nối bó với đòn và giữ các điểm nắm
  theo cùng chuyển động.

## Chữ trên hình

### StorySubtitle — phụ đề nền đen cho khung 576p

- **File:** [`lib/illustrated-story/StorySubtitle.tsx`](../../../../packages/example/src/lib/illustrated-story/StorySubtitle.tsx) · `StorySubtitle`, `StorySubtitleProps`
- **Từ khóa:** phụ đề, chữ dưới màn hình, subtitle, caption, lời thoại
- **Khung · thời gian:** HTML, đáy cách 22 px, rộng tối đa 900 px, chữ 600 24/33 px · không phụ thuộc frame
- **Props:** `text` (dùng `\n` để ngắt; rỗng thì không vẽ), `align` (`'center'` hoặc `null`)
- **Dùng ở:** `StoryCaptionTrack` trong `TaySonKhoiTruyen/Film.tsx`, nhánh chữ của `DuMotDotXuong/Film.tsx` · 5 phim (Tây Sơn Ch01–04, DuMotDotXuong)
- **Lưu ý:** mục tiêu ≤ 55 ký tự/dòng, xem ảnh thật để phát hiện tự xuống
  dòng. Font hệ thống "Segoe UI" (nợ kỹ thuật).

### StoryCaptionTrack — lớp phụ đề chỉnh được theo cảnh

- **File:** [`lib/illustrated-story/StoryCaptionTrack.tsx`](../../../../packages/example/src/lib/illustrated-story/StoryCaptionTrack.tsx) · `StoryCaptionTrack`, `StoryCaptionTrackProps`
- **Từ khóa:** phụ đề, track phụ đề, caption track, subtitle track, chỉnh phụ đề trong Studio
- **Khung · thời gian:** `useCurrentFrame()` của Sequence cảnh; `startMs`/`endMs` tính theo cảnh, không theo toàn phim
- **Props:** `name`, `captions: Caption[]` (từ `@remotion/captions`)
- **Dùng ở:** `TaySonKhoiTruyen/Film.tsx#Film` · 4 phim (Tây Sơn Ch01–04).
- **Lưu ý:** `Interactive.create` với `Interactive.captionsSchema`, nên sửa được trong Studio.

### InstrumentReadout — màn hình thiết bị trong cảnh

- **File:** [`lib/illustrated-story/InstrumentReadout.tsx`](../../../../packages/example/src/lib/illustrated-story/InstrumentReadout.tsx) · `InstrumentReadout`, `InstrumentReadoutProps`
- **Từ khóa:** bảng thông số, màn hình, đồng hồ đo, hologram, readout, screen, hud, instrument, thẻ thông tin, cảnh báo
- **Khung · thời gian:** HTML rộng theo cha; cao 148 px (`full`) hoặc 86–103 px (`compact`) · không phụ thuộc frame
- **Props:** `label`, `status`, `level` (`normal | warning | critical`), `value`, `numeric`, `detail` (hoặc `null`), `density`, `footer` (`{kind: 'action', text}` · `{kind: 'progress', amount}` · `null`), `visibility` 0–1
- **Dùng ở:** `TaySonKhoiTruyen/Laboratory.tsx` (thiết bị phòng lõi) · 4 phim (Tây Sơn Ch01–04).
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
- Hạ tầng còn thiếu: thẻ tựa chung và font tiếng Việt cho lớp chữ dùng chung.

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
