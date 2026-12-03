---
name: create-night-story-video
description: 'Dựng, kiểm tra và chuẩn bị đăng YouTube cho phim kể chuyện 2D có lời kể trong repo này. Dùng cho “truyện ma 2D”, “theo phong cách Dư một đốt xương”, tập Tây Sơn/Dã Sử Quán hoặc series mới, phân cảnh, animatic, xem và chấm một bản dựng có sẵn (góc máy lặp, lời kể lệch hình, cắt khung), tái dùng nhân vật/đạo cụ, đồng bộ lời kể–phụ đề, xuất 1080p, và cả khi hỏi tập phim có an toàn để kiếm tiền trên YouTube không (giới hạn quảng cáo, nội dung trẻ em, công bố AI, nội dung lặp lại, thumbnail). Use for editable illustrated story episodes even if Remotion is not mentioned. Không dùng cho phụ đề video nói chung, cắt lại MP4 hay sửa lõi Remotion/Studio.'
---

# Sản xuất phim 2D minh họa có lời kể

Quy trình cho các phim trong `packages/example/src/<Series>/`. Mỗi tập phải đạt
chất lượng điện ảnh, có câu chuyện riêng, đủ điều kiện đăng YouTube, và để lại
component tốt hơn cho tập sau. Phong cách mặc định:
[Dư một đốt xương](references/styles/du-mot-dot-xuong.md). Với lịch sử giả
tưởng, tham khảo hồ sơ [Tây Sơn](references/styles/tay-son.md).

Không dùng skill này để tách tài nguyên từ MP4 của phim mẫu, hay để sửa lõi
Remotion/Studio. `DuMotDotXuong` là bản học phong cách dựng từ video của người
khác: **không bao giờ đăng nó** hay bê nội dung của nó vào tập mới.

## Quy trình sản xuất (mỗi bước có công cụ chặn lỗi)

1. **Khung tập:** `node .agents/skills/create-night-story-video/scripts/new-episode.mjs --folder <Thư mục> --comp <Id> --slug <slug> --title "<Tên>" --sets <bốiCảnh,…>`.
   Sinh sẵn khung 1024×576, kịch bản có danh sách góc máy, khung tập dùng chung
   từ `lib/illustrated-story/episode.ts`, `CameraRig` với các góc đã dựng bằng
   bố cục, nhân vật mấp máy miệng theo câu, và README có hồ sơ phát hành để
   trống. Không chép thư mục của tập trước. Tạo thẳng trong
   `packages/example/src/<Thư mục>` (mặc định) để typecheck, Studio và
   render-keyframes chạy được với dependency Remotion đã có, không cần mã hay
   media từ các phim Tây Sơn. Nếu chỉ được phép làm nháp ngoài `src`, hãy
   kiểm `shot-plan`/`check-captions` trên module kịch bản tự đủ (không import
   `lib/`), hoặc chờ được phép đặt tập dưới `src` để kiểm `story.ts` đã sinh.
   **Không tạo junction/symlink** trỏ vào `lib/`.
   Với tập mới của Dã Sử Quán, dùng `--profile da-su-quan` (xem
   [mẫu series](references/styles/tay-son.md#5-chữ)); không áp lại mẫu cho tập đã hoàn thành.
2. **Kịch bản và góc máy** trong `story.ts` → `shot-plan.mjs` (G11) và
   `series-check.mjs --prefix <TiềnTốSeries> --new <Thư mục>` (G13) **trước khi
   vẽ**. Nếu đây là tập đầu, ghi rõ chưa có tập trước để so.
3. **Animatic** trong Studio → `check-captions` (G2), khung giữa mỗi góc
   (`shot-plan --frames` → `render-keyframes`) → `plan-sheet.py`.
4. **Vẽ chi tiết và diễn xuất** theo [motion-acting](references/motion-acting.md):
   `InkFigure.acting`, `motion.ts`, `CameraRig`.
5. **Kiểm toàn bộ** G1–G13, xuất 1080p bằng `--scale=1.875`, rồi
   `check-loudness` (G12; `--fix-out` ghi bản chuẩn hóa mới) và `check-release` (G8).

## Nguyên tắc nền

1. **Dùng lại → mở rộng → tạo mới, cho code.** Mỗi bản sao component là một
   nơi lệch phong cách và lỗi về sau. Chỉ tạo mới khi đã tìm và ghi rõ vì sao
   ứng viên không dùng hoặc mở rộng an toàn được.
2. **Không dùng lại câu chuyện.** Cốt truyện, xung đột, cú hé lộ, kết cục, bố
   cục khung chính và lời kể phải mới ở mỗi tập. YouTube tắt kiếm tiền cả kênh
   khi các video trông như làm từ một khuôn (chính sách "nội dung không chân
   thực"). Tái dùng code giúp làm nhanh; câu chuyện riêng giúp giữ được kênh.
3. **Thay đổi chạm nhiều phim phải được duyệt trước**, gồm: component trong
   `lib/` hoặc thư mục phim khác đang được import, `scripts/voiceover`, entry
   hay story của phim khác, tách module dùng chung. Cách trình bày ở
   [bản thiết kế](references/episode-blueprint.md#thay-đổi-chạm-nhiều-phim-cách-xin-duyệt).
4. **Khung chuẩn 1024×576 @ 24 fps; bản 1080p render với `--scale=1.875`.**
   Mọi primitive vẽ trong hệ này, cả SVG lẫn số px của lớp HTML. Không đổi mỗi
   `width`/`height` lên 1920×1080 khi lớp HTML còn dùng px 576p.
5. **Tất định.** Cùng một khung phải ra cùng một ảnh: ID SVG theo `useId()`,
   noise có seed, không `Math.random`/`Date`, thời gian lấy từ đồng hồ cảnh.
6. **Không gọi API tính phí khi chưa được cho phép rõ cho đúng bước đó**
   (ElevenLabs `--sample`, `--generate`).
7. **Sợ hãi bằng manh mối, không bằng máu me.** Cảnh bạo lực, xác chết, thú bị
   hại vẫn kể được nếu cắt trước khoảnh khắc đồ họa. Vừa hay hơn về điện ảnh,
   vừa giữ được quảng cáo. Chi tiết ở [chính sách YouTube](references/youtube-policy.md).
8. **Mọi lớp chỉnh được độc lập.** Không nướng chữ vào hình; cảnh, phụ đề, lời
   kể, hiệu ứng đi trên track riêng theo [remotion-new-markup](../remotion-new-markup/SKILL.md).

## 1. Brief và hồ sơ phong cách

- Đọc hồ sơ của series, không áp bảng màu kinh dị cho mọi thể loại. Với series
  mới, ghi hồ sơ vào README theo 9 mục của hồ sơ mẫu; chỉ đưa hồ sơ vào skill
  khi cần dùng lại.
- Chốt: logline, thời lượng, giọng và vùng miền, phụ đề, nơi phát hành. Nếu
  đăng YouTube, chốt thêm: **đối tượng** (truyện ma, chết chóc, bạo lực → không
  dành cho trẻ em), có cần nhãn giả tưởng không, và **tập này khác các tập
  trước ở đâu** (mâu thuẫn, kết cục, bối cảnh, cơ chế kể). Với series, đọc và
  cập nhật **sổ cái series** (mẫu ở [hồ sơ Tây Sơn §12](references/styles/tay-son.md#12-sổ-cái-series-và-bài-học-từ-chương-0104-23112026)):
  tập mới phải khác ở ít nhất 3 cột, kể cả kiểu kết và khuôn tên tập.
- Khi yêu cầu mới nhất của người dùng khác mặc định, theo yêu cầu.

## 2. Kịch bản dữ liệu → phân cảnh → animatic

- Viết lời kể trong `story.ts` theo hợp đồng `beat()` / `card()` trong
  [bản thiết kế](references/episode-blueprint.md#hợp-đồng-dữ-liệu): một nguồn
  duy nhất cho phụ đề, độ dài nháp và lời kể. Ngắt dòng bằng `|`, tối đa 2 dòng.
- Bảng phân cảnh trong README: **mốc → manh mối/hành động → cỡ cảnh và góc →
  chuyển động và chữ → âm thanh → component**. Viết cảnh nhạy cảm ở mức không
  đồ họa ngay từ phân cảnh; sửa sau khi đã vẽ tốn gấp nhiều lần.
- Kèm **danh sách góc máy ngay trong `story.ts`** bằng `shot(lens, picture,
...lines)` ([hợp đồng](references/episode-blueprint.md#hợp-đồng-dữ-liệu)):
  mỗi góc ghi cỡ cảnh, góc khi khác ngang tầm mắt, và **thay đổi hình** (ai làm
  gì, đạo cụ đổi ra sao). Câu nào không ghi được thay đổi hình thì đó là chỗ
  phim sẽ thành slideshow. Chạy `shot-plan.mjs` (G11) **trước khi vẽ**: sửa
  kế hoạch rẻ hơn nhiều so với sửa hình. Ngân sách góc ở
  [§2a](references/cinematic-craft.md#2a-danh-sách-góc-máy-và-chống-slideshow);
  cách **vẽ ra** góc thấp, cao, qua vai, qua tiền cảnh trong tranh phẳng ở
  [§2b](references/cinematic-craft.md#2b-dựng-góc-máy-trong-tranh-2d-phẳng).
- Dựng animatic trước: cảnh bằng primitive sẵn có với timing nháp, chạy
  `check-captions`, xem nhịp trong Studio, rồi mới vẽ chi tiết.
- Nếu chỉ được giao lập kế hoạch, dừng ở brief, phân cảnh và bảng tái dùng;
  không sửa mã, tạo âm thanh hay xuất phim.

## 3. Tìm component trước khi viết code

1. Đọc `AGENTS.md`, xem `git status` và giữ nguyên công việc đang dở của người dùng.
2. Dò theo chức năng, cả tiếng Việt lẫn tiếng Anh. Trình dò khớp tên, props,
   chú thích và **Từ khóa** trong [danh mục](references/component-catalog.md),
   xếp `lib/` lên trước và ẩn tệp test:

   ```sh
   node .agents/skills/create-night-story-video/scripts/find-components.mjs packages/example/src "tối mép" vignette
   node .agents/skills/create-night-story-video/scripts/find-components.mjs packages/example/src subtitle --props --usages
   ```

   Kết quả là gợi ý, không phải kết luận tương thích. Nếu không thấy ứng viên,
   dùng `grep`/`glob` và xem khoảng trống trong danh mục.

3. Mở implementation và một call site. Kiểm tra export, props, hệ tọa độ, nguồn
   thời gian, bảng màu/nét viền, asset, dependency. Không import module có
   `registerRoot()` hoặc có side effect lúc import.
4. Ghi một dòng cho mỗi khả năng vào README của tập: **nhu cầu | file#symbol đã
   đọc (hoặc phạm vi + từ khóa đã dò) | quyết định | lý do**.
   - **Dùng lại:** import và truyền props. Không chép implementation chỉ để
     đổi màu hay timing.
   - **Mở rộng:** thêm biến thể nhỏ, giữ mặc định cho call site cũ. Nếu chạm
     phim khác thì theo nguyên tắc 3.
   - **Tạo mới:** chỉ cho phần còn thiếu. Không ép dùng component đúng tên
     nhưng sai chức năng hoặc sai phong cách.

## 4. Khung tập phim

Theo [bản thiết kế](references/episode-blueprint.md): cây thư mục, hợp đồng dữ
liệu, đồng hồ cảnh `useSceneClock`/`cueFrame`, tài nguyên và lệnh Studio.
Tạo tập bằng `new-episode.mjs`; khung trung lập (`createScript`, `createTimeline`,
`useShotClock`) import từ `lib/illustrated-story/episode.ts`, chỉ phần riêng của
tập (bối cảnh, dàn nhân vật, âm thanh) nằm trong thư mục tập. `useShotClock`
cho biết góc máy đang chiếu theo câu kể, nên cảnh tự đổi hình đúng kế hoạch.
**Không import bất cứ thứ gì từ thư mục của phim khác**, kể cả chương trước
cùng series. Cần một bộ dựng cảnh của chương trước thì đề xuất nâng lên `lib/`
(cần duyệt) hoặc chép phần nhỏ nhất kèm nguồn; xem
[bộ dựng cảnh dùng chung](references/episode-blueprint.md#bộ-dựng-cảnh-dùng-chung-và-cách-nâng-lên-lib).

## 5. Component dùng chung mới

- Để chi tiết chỉ dùng một cảnh trong thư mục tập. Khả năng thực sự dùng chung
  đặt tại `packages/example/src/lib/illustrated-story/<KhảNăng>.tsx`, đặt tên
  theo khả năng (`LanternGlow`), không theo tên tập. Export cả component và
  kiểu props. Không tạo thư viện trống hay dời hàng loạt để dự phòng.
- Hợp đồng:
  - tọa độ trong khung 1024×576, hoặc điểm neo và `scale` rõ ràng;
  - primitive có chuyển động nhận `seconds`/tiến độ qua prop;
  - không import từ thư mục phim; không chứa lời kể hay timing của tập;
  - ưu tiên props nội bộ `T | null` nếu giá trị được phép rỗng; không phá API
    hoặc call site đang chạy;
  - chữ mới dùng font cục bộ đã duyệt theo [bản thiết kế](references/episode-blueprint.md#font-và-tài-nguyên-chữ).
- Thử hai instance khác props trong cùng một cảnh; chạy
  `render-keyframes --repeat 2`. Thêm mục vào danh mục, rồi chạy `audit-skill.mjs`.

## 6. Hình ảnh điện ảnh

Áp dụng [ngữ pháp điện ảnh](references/cinematic-craft.md) cùng hồ sơ phong
cách: manh mối hiện trước lời giải thích; cắt theo mốc lời kể; liên tục hướng
nhìn và nhận diện; tay/chân và đạo cụ có điểm tựa ở mọi khung tiếp xúc (vỗ
vai, cầm, đặt, giẫm); chiều sâu nhiều lớp; ánh sáng có nguồn; chuyển động phụ
tất định; mỗi tập có ít nhất một hình ảnh hoặc cơ chế kể chưa dùng ở tập trước.

Nhân vật hành động hoặc nói: theo [diễn xuất và chuyển động](references/motion-acting.md).
Import [`lib/illustrated-story/motion.ts`](../../../packages/example/src/lib/illustrated-story/motion.ts)
(tư thế chính, chuẩn bị, trễ giữa bộ phận, lắng, thở, chớp mắt không đều,
`talk` + `speechWindows` cho khẩu hình), truyền `acting` cho `InkFigure`
(miệng, nghiêng đầu, ngả thân, hướng mắt), và đặt cảnh trong `CameraRig` /
`DepthLayer` cho đẩy máy, lia, thị sai.

Lỗi đã gặp ở bốn chương Tây Sơn thật (22–23/11/2026); chặn từ phân cảnh vì sửa
sau rất tốn. Bằng chứng và mốc ở [hồ sơ Tây Sơn §11–12](references/styles/tay-son.md#12-sổ-cái-series-và-bài-học-từ-chương-0104-23112026).

- **Kế hoạch tốt, hình không làm theo.** Story ghi "góc thấp sát da", ảnh vẫn
  ngang tầm mắt. Mỗi góc phải được **vẽ ra** theo §2b, rồi soát bằng `plan-sheet`.
- **Dàn hàng ngang trước cùng phông** suốt 2–3 phút. Xếp người theo đường chéo
  sâu, đổi phía nhìn, đưa tiền cảnh vào.
- **Nhân vật như rối cắt giấy:** cả khối xoay theo một biến tiến độ, nhịp
  `Math.sin` đều như máy, người nói không mấp máy miệng.
- **Lời kể đi một đằng, hình một nẻo** khi né cảnh đồ họa: dùng hậu quả, bóng,
  cận vật, không giữ khung bình yên.
- **Cắt khung hỏng chủ thể:** cụt đầu, nửa con vật ở góc, khung gần trống
  ([§3a](references/cinematic-craft.md#3a-cắt-khung-chủ-thể)).
- **Mô-típ chèn lặp** (bàn tay lớn 3–9 lần mỗi tập) và **cùng kiểu kết** qua
  các chương: hại chất lượng và rủi ro "lặp khuôn" ở cấp kênh.

## 7. Âm thanh và lời kể

- Ưu tiên giọng người dùng cung cấp hoặc đã duyệt.
- **Tập mới dùng engine chung [`packages/night-audio`](../../../packages/night-audio/README.md)**
  (lệnh đầy đủ trong README tập do `new-episode.mjs` tạo). Thứ tự:
  `from-story` → `estimate` → `sample` → người dùng nghe → `approve` →
  `generate` → `build` → `qa` → `sound-estimate`/`mix` → `master`.
  - Lệnh tính phí (`sample`, `generate`, `sound-generate`, `qa --stt`) chỉ chạy
    khi người dùng cho phép **đúng bước đó**, kèm `--confirm-spend`; ngân sách là
    `budgetCredits` trong plan. Báo số credit `estimate` trước khi xin phép.
  - Không tự `approve` giọng thay người dùng: họ phải nghe mẫu trước.
  - Khóa chỉ nằm trong `.env` gốc; engine không đưa khóa vào log, cache hay public.
    Test của engine chạy không khóa, không mạng (`bun run test`).
  - `from-story` giữ nguyên chữ phụ đề, thẻ im tiếng và tail của từng beat, nên
    `narration.json` qua `createTimeline(story).narrationSchema`. Câu `[NHÁP]` bị chặn.
  - Cảnh đối thoại nhiều giọng: `--speaker <khóa>=<voice id> --dialogue <cảnh>`
    (Text to Dialogue, ≤ 10 giọng). Khẩu hình: `talkSynced(t, scene.mouth?.[khóa], speech, seed)`
    trong `motion.ts`; thiếu dữ liệu thì tự về `talk()`.
  - `qa` miễn phí soát căn chỉnh; `qa --stt` bắt đọc sai, thiếu, thừa, lặp. Lỗi
    phát âm tên riêng sửa bằng `lexicons`/`textRules` trong plan, không sửa phụ đề.
- **Tập cũ (Tây Sơn 01–10):** giữ script riêng của từng tập; xuất bản thu đã duyệt
  từ cache bằng script offline theo [bản thiết kế](references/episode-blueprint.md),
  không gọi API. Pipeline cũ `scripts/voiceover/elevenlabs.ts` đã hỏng và ngừng dùng;
  đừng chạy, đừng sửa.
- Nhạc nền, không khí, hiệu ứng: `sound-plan.json` của tập. Nguồn rẻ trước:
  `procedural` (miễn phí) → `file`/`library` (dùng lại) → `elevenlabs` (tính phí,
  cache vĩnh viễn). Engine chuẩn hóa từng nguồn theo bus, giảm nhạc khi có lời kể;
  thẻ tựa và kết không có lời kể; hiệu ứng neo vào câu (`{"line": "<id>"}`).
  Ghi nguồn và giấy phép vào README.
- **Dã Sử Quán — tập mới:** Chân thẻ tựa và thẻ kết ghi đúng
  **“Lịch sử giả tưởng · Sản phẩm sáng tạo của Dã Sử Quán”**. Không chèn thông tin
  giọng AI vào hình, phụ đề hay thẻ chữ; nếu bản đăng dùng giọng AI, ghi trong
  mô tả YouTube. Đây là nhận diện của kênh, không phải khai báo AI của YouTube.
- Bản xuất đạt **−14 ± 2 LUFS, đỉnh thực ≤ −1 dBTP** (G12, `check-loudness.mjs`).
  YouTube hạ bản quá to nhưng không nâng bản nhỏ; MP4 Chương 01 ở −17,6 LUFS
  nghe yếu hơn hẳn video khác. `--fix-out <tệp mới>` chuẩn hóa hai lượt
  (loudnorm tuyến tính, giữ tỉ lệ lời/nhạc, copy hình) và không ghi đè bản gốc;
  thử trên 60 s Chương 01: −17,8 → −14,0 LUFS, đỉnh −1,5 dBTP.

## 8. Kiểm tra chất lượng

Chạy các cổng G1–G13 trong [cổng chất lượng](references/quality-checklist.md)
(G13: `series-check.mjs` so tập mới với các tập trước của series):
typecheck và format, `check-captions`, `render-keyframes` ở độ phân giải giao
với danh sách khung bắt buộc, tất định (`--repeat 2`), hồi quy `--compare` khi
sửa code dùng chung, phát toàn phim trong Studio, `audit-skill` (tự dò mọi phim:
khung 1024×576, import chéo), `check-release` cho bản sẽ đăng, **độ đa dạng góc
máy** (`shot-variety.py`), **khớp lời–hình** (`cue-frames.mjs`), **kế hoạch góc
máy và hình đúng kế hoạch** (`shot-plan.mjs` + `plan-sheet.py`) và **độ ồn bản
xuất** (`check-loudness.mjs`). Hash trùng chỉ cho biết ảnh ổn định; G9 đạt
không chứng minh dàn dựng đa dạng. Cổng nào chưa chạy thì ghi rõ.

Khi chỉ cập nhật skill hoặc mẫu, kiểm mã sinh và hồ sơ mẫu trong thư mục tạm;
không sửa tập đã hoàn thành và không render video để thử mẫu.

Khi người dùng nhờ **đánh giá một bản dựng có sẵn**: xem khung thật (render
keyframes hoặc Studio), không chỉ đọc mã hay README; ghi lỗi theo mốc thời
gian; nói rõ phần chưa kiểm được (ví dụ chưa nghe âm thanh). Không sửa phim
nếu chỉ được giao đánh giá; ảnh QA để ngoài thư mục tập (`out/skill-review/…`).
Ưu tiên dùng lại bộ QA PNG và MP4 đã có (trích khung bằng ffmpeg) thay vì
render lại; chạy `shot-plan` + `plan-sheet` trên bộ khung theo câu có sẵn để
thấy ngay chỗ hình không làm theo kế hoạch.

## 9. Chuẩn bị đăng YouTube

Đọc [chính sách YouTube](references/youtube-policy.md) khi brief có đăng
YouTube. Trước khi bàn giao bản sẽ đăng:

- Điền mục **Hồ sơ phát hành YouTube** trong README theo mẫu: đối tượng, giới
  hạn độ tuổi, công bố AI, nguồn giọng/nhạc/font/hình, khác biệt với các tập
  trước, tiêu đề, thumbnail, nhãn giả tưởng, tự đánh giá quảng cáo theo nhóm
  kèm mốc thời gian.
- **Tách mô tả và khai báo:** Với Dã Sử Quán, nếu bản sẽ đăng có giọng AI thì
  **Mô tả YouTube** có câu “Video sử dụng giọng kể tổng hợp bằng AI.” Dù đã
  ghi trong mô tả, vẫn đối chiếu [hướng dẫn AI chính thức](https://support.google.com/youtube/answer/14328491?hl=vi)
  trên bản cuối và ghi **Công bố AI: Có/Không — lý do** trong hồ sơ. Người đăng
  xác nhận riêng mục **Thuộc tính → Sử dụng AI** trong YouTube Studio theo tiêu
  chí hiện hành; không suy ra phải chọn Không chỉ vì hình là hoạt hình.
- Chạy `check-release.mjs` (G8) và xem lại **mọi** mốc nó nêu trong phim.
- Thumbnail là một khung có thật trong phim, không máu, không thương tích,
  không gây hiểu lầm. 15 giây đầu không có hình đồ họa.
- Không hứa chắc được kiếm tiền; YouTube xét theo ngữ cảnh. Không tự tải lên,
  đổi cài đặt kênh hay điền bảng tự chứng nhận hộ người dùng.

## 10. Giao

- Gửi đúng URL Studio do CLI in ra nếu đã bật. Chỉ render MP4 khi được yêu
  cầu (khung chuẩn 1024×576 → 1080p với `--scale=1.875`).
- Tóm tắt: bảng dùng lại / mở rộng / tạo mới, kết quả từng cổng, các mốc chính
  sách cần người xem lại, giới hạn còn lại, và thay đổi nhiều phim đang chờ duyệt.
- README của tập và danh mục đã cập nhật; `audit-skill.mjs` sạch.
