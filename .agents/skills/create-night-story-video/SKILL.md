---
name: create-night-story-video
description: 'Dựng, kiểm tra và chuẩn bị đăng YouTube cho phim kể chuyện 2D có lời kể trong repo này. Dùng cho “truyện ma 2D”, “theo phong cách Dư một đốt xương”, tập Tây Sơn tiếp theo hoặc series mới, phân cảnh, animatic, xem và chấm một bản dựng có sẵn (góc máy lặp, lời kể lệch hình, cắt khung), tái dùng nhân vật/đạo cụ, đồng bộ lời kể–phụ đề, xuất 1080p, và cả khi hỏi tập phim có an toàn để kiếm tiền trên YouTube không (giới hạn quảng cáo, nội dung trẻ em, công bố AI, nội dung lặp lại, thumbnail). Use for editable illustrated story episodes even if Remotion is not mentioned. Không dùng cho phụ đề video nói chung, cắt lại MP4 hay sửa lõi Remotion/Studio.'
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
  trước ở đâu** (mâu thuẫn, kết cục, bối cảnh, cơ chế kể).
- Khi yêu cầu mới nhất của người dùng khác mặc định, theo yêu cầu.

## 2. Kịch bản dữ liệu → phân cảnh → animatic

- Viết lời kể trong `story.ts` theo hợp đồng `beat()` / `card()` trong
  [bản thiết kế](references/episode-blueprint.md#hợp-đồng-dữ-liệu): một nguồn
  duy nhất cho phụ đề, độ dài nháp và lời kể. Ngắt dòng bằng `|`, tối đa 2 dòng.
- Bảng phân cảnh trong README: **mốc → manh mối/hành động → cỡ cảnh và góc →
  chuyển động và chữ → âm thanh → component**. Viết cảnh nhạy cảm ở mức không
  đồ họa ngay từ phân cảnh; sửa sau khi đã vẽ tốn gấp nhiều lần.
- Kèm **danh sách góc máy**: mỗi câu kể có hành động thấy được được gán một
  góc máy (setup) và **thay đổi hình** của nó (ai làm gì, đạo cụ đổi ra sao).
  Câu nào không ghi được thay đổi hình thì đó là chỗ phim sẽ thành slideshow.
  Ngân sách và cách đổi góc ở
  [ngữ pháp điện ảnh §2a](references/cinematic-craft.md#2a-danh-sách-góc-máy-và-chống-slideshow).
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
Tạo khung cục bộ cho tập, tái dùng component trong `lib/illustrated-story/`;
không import entry, kịch bản hay timeline gắn với tập khác.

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

Ba lỗi đã gặp ở bản dựng thật (`ChetOTuongLai`, 22/11/2026), cần chặn ngay từ
phân cảnh vì sửa sau rất tốn:

- **Một góc máy kéo dài nhiều phút.** Phòng lõi giữ cùng một bố cục ~2,5 phút,
  rừng giữ cùng khung hai nhân vật + hổ ~4 phút, chỉ khác zoom nhẹ. Người xem
  thấy ảnh tĩnh có lời đọc; YouTube có thể coi là slideshow.
- **Lời kể đi một đằng, hình một nẻo.** "Nó chồm dậy, hất Trần Phong văng đi",
  "lưng hắn đập vào thân cây" nhưng khung vẫn là hai nhân vật đứng yên. Né cảnh
  đồ họa không có nghĩa là không có gì xảy ra: dùng hậu quả, bóng, cận vật.
- **Cắt khung hỏng chủ thể.** Đầu nhân vật chạm mép trên, nửa con hổ thò vào
  góc, chân dung hổ thành "đầu đặt trên khối nâu", khung gần như trống chỉ có
  vài vòng tròn. Xem [§3a](references/cinematic-craft.md#3a-cắt-khung-chủ-thể).

## 7. Âm thanh và lời kể

- Ưu tiên giọng người dùng cung cấp hoặc đã duyệt.
- **Trạng thái pipeline ElevenLabs (22/11/2026):** `scripts/voiceover/elevenlabs.ts`
  và `publish-tay-son.ts` import `TaySon/story.ts`, `TaySon/narration.ts` đã bị
  xóa, nên không chạy được, kể cả `--dry-run`. Đừng thử chạy và đừng tự sửa.
  Báo người dùng; sửa pipeline là thay đổi chạm nhiều phim, cần duyệt riêng.
- Khi pipeline chạy được, theo [quy trình voiceover](../../../packages/example/scripts/voiceover/README.md):
  `--dry-run` trước; `--sample --confirm-spend` và `--generate --confirm-spend`
  chỉ khi người dùng cho phép đúng bước đó; khóa không vào bundle hay public dir.
- Bản thu đã tạo: xuất bản thu đã duyệt từ cache bằng script offline theo
  [bản thiết kế](references/episode-blueprint.md), không gọi API.
- Nhạc nền và hiệu ứng: tạo offline, ghi nguồn
  vào README. Nhạc giảm khi có lời kể; thẻ tựa và kết không có lời kể; hiệu ứng
  neo vào mốc câu qua `cueFrame`.

## 8. Kiểm tra chất lượng

Chạy các cổng G1–G10 trong [cổng chất lượng](references/quality-checklist.md):
typecheck và format, `check-captions`, `render-keyframes` ở độ phân giải giao
với danh sách khung bắt buộc, tất định (`--repeat 2`), hồi quy `--compare` khi
sửa code dùng chung, phát toàn phim trong Studio, `audit-skill`, `check-release`
cho bản sẽ đăng, **độ đa dạng góc máy** (`shot-variety.py`) và **khớp lời–hình**
(`cue-frames.mjs` → render khung giữa mỗi câu kể). Hash trùng chỉ cho biết ảnh
ổn định, không thay việc xem bố cục và các mốc tiếp xúc. Cổng nào chưa chạy
thì ghi rõ.

Khi người dùng nhờ **đánh giá một bản dựng có sẵn**: xem khung thật (render
keyframes hoặc Studio), không chỉ đọc mã hay README; ghi lỗi theo mốc thời
gian; nói rõ phần chưa kiểm được (ví dụ chưa nghe âm thanh). Không sửa phim
nếu chỉ được giao đánh giá; ảnh QA để ngoài thư mục tập (`out/skill-review/…`).

## 9. Chuẩn bị đăng YouTube

Đọc [chính sách YouTube](references/youtube-policy.md) khi brief có đăng
YouTube. Trước khi bàn giao bản sẽ đăng:

- Điền mục **Hồ sơ phát hành YouTube** trong README theo mẫu: đối tượng, giới
  hạn độ tuổi, công bố AI, nguồn giọng/nhạc/font/hình, khác biệt với các tập
  trước, tiêu đề, thumbnail, nhãn giả tưởng, tự đánh giá quảng cáo theo nhóm
  kèm mốc thời gian.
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
