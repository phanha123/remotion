# Cổng chất lượng trước khi giao

Chạy từ gốc repo trừ khi ghi khác. Dùng công cụ và tài nguyên cục bộ đã có;
không tự cài dependency, tải browser hoặc gọi API tính phí. Thay `<Series>`,
`<slug>`, `<Comp>` theo tập. Với tác vụ chỉ lập kế hoạch, liệt kê cổng cần chạy
và ghi rõ chưa kiểm, thay vì chạy đủ quy trình dựng phim.

## Các cổng

| Cổng | Kiểm tra                               | Lệnh                                                                                                                                                                                                                                                  | Đạt khi                                                                                                                                                                      |
| ---- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1   | Kiểu và định dạng                      | `bunx --no-install tsc -p packages/example/tsconfig.json --noEmit`; từ `packages/example`: `bunx --no-install oxfmt --check src/<Series>`                                                                                                             | Không lỗi mới so với baseline; định dạng sạch                                                                                                                                |
| G2   | Phụ đề                                 | `bun .agents/skills/create-night-story-video/scripts/check-captions.mjs packages/example/src/<Series>/story.ts`; sau khi có giọng, chạy lại với `out/<slug>/public/<slug>/narration.json`                                                             | 0 lỗi; cảnh báo đã xem và giải trình                                                                                                                                         |
| G3   | Khung hình ở bản giao                  | `node .agents/skills/create-night-story-video/scripts/render-keyframes.mjs --entry packages/example/src/<Series>/entry.tsx --comp <Comp> --public-dir out/<slug>/public --frames <danh sách> --scale 1.875 --repeat 2`                                | Đã xem `index.html`; bố cục, phụ đề, manh mối và thẻ chữ đúng                                                                                                                |
| G4   | Tất định                               | Cùng lệnh G3 (`--repeat 2`)                                                                                                                                                                                                                           | Mọi khung giống nhau giữa hai lần render                                                                                                                                     |
| G5   | Hồi quy phim cũ                        | Khi sửa code dùng chung: chạy G3 cho từng phim bị ảnh hưởng trước khi sửa, sau đó chạy lại với `--compare <thư mục lần trước>`                                                                                                                        | Không có khung đổi ngoài dự kiến                                                                                                                                             |
| G6   | Phát trong Studio                      | Mở entry theo [bản thiết kế](episode-blueprint.md#tài-nguyên-và-studio), phát và tua quanh các lần cắt, xem hết bản sắp giao                                                                                                                          | Không lỗi ngoài dự kiến; nghe rõ lời, tiếng và phụ đề đúng chỗ                                                                                                               |
| G7   | Skill, danh mục, khung phim            | `node .agents/skills/create-night-story-video/scripts/audit-skill.mjs --no-bench` (tự dò mọi phim dùng `lib/illustrated-story`)                                                                                                                       | 0 liên kết hỏng, 0 symbol mất, mọi phim 1024×576, không import chéo mới giữa thư mục phim                                                                                    |
| G8   | Phát hành YouTube                      | `bun .agents/skills/create-night-story-video/scripts/check-release.mjs packages/example/src/<Series>/README.md --story <story.ts hoặc narration.json>`                                                                                                | Hồ sơ đủ, 0 lỗi; đã xem trong phim mọi mốc công cụ nêu                                                                                                                       |
| G9   | Đa dạng góc máy                        | G3 với `--auto <thời lượng giây / 5> --scale 1 --out <dir mới>`, rồi `python -X utf8 .agents/skills/create-night-story-video/scripts/shot-variety.py <dir>`                                                                                           | Không bố cục nào giữ > 20 s hoặc chiếm > 12% thời lượng mà không có lý do ghi trong README; đã xem `variety.jpg`                                                             |
| G10  | Khớp lời–hình                          | `bun .agents/skills/create-night-story-video/scripts/cue-frames.mjs <story.ts hoặc narration.json> --list [--scene id,…]` → đưa vào `render-keyframes --frames`                                                                                       | Mọi câu có hành động thấy được: khung giữa câu cho thấy đúng hành động/hậu quả và đúng chủ ngữ                                                                               |
| G11  | Kế hoạch góc máy và hình đúng kế hoạch | Trước khi vẽ: `bun …/scripts/shot-plan.mjs <story.ts>`. Sau khi dựng: `shot-plan … [--narration narration.json] --json plan.json`, `--frames` → `render-keyframes --frames`, rồi `python -X utf8 …/scripts/plan-sheet.py <dir> plan.json --out <ảnh>` | 0 lỗi kế hoạch; mỗi góc có cỡ cảnh ghi rõ; trên ảnh, góc thấp/cao/qua vai/qua tiền cảnh thực sự được dựng như [§2b](cinematic-craft.md#2b-dựng-góc-máy-trong-tranh-2d-phẳng) |
| G12  | Độ ồn bản xuất                         | `node …/scripts/check-loudness.mjs <bản xuất .mp4 hoặc mix .wav>`                                                                                                                                                                                     | −14 ± 2 LUFS, đỉnh thực ≤ −1 dBTP; chưa đạt thì `--fix-out <tệp mới>` (bản gốc giữ nguyên)                                                                                   |
| G13  | Không lặp series                       | `bun …/scripts/series-check.mjs --prefix <TiềnTố> --new <Thư mục tập mới> [--motif HandInsert,…]`                                                                                                                                                     | Lời trùng ≤ 12 %, câu kết ≤ 25 %, góc cùng tên ≤ 30 %, tên không cùng mở đầu; mô-típ chèn ≤ 3 lần/tập                                                                        |

- Lệnh G3 mẫu dành cho bản 1080p từ composition 1024×576; chọn `--scale 1` nếu
  đang kiểm composition 1920×1080. `--auto 12` chỉ dùng khảo sát, không thay
  danh sách khung bắt buộc. `--seconds` làm tròn đến frame gần nhất.
- `render-keyframes` cần Chromium đã có. Nếu không tìm được cache, truyền
  `--browser-executable <đường dẫn cục bộ>`; công cụ không tự tải. Chọn `--out`
  mới; không ghi đè QA cũ. Chỉ dùng `--bundle` khi **cả nguồn và asset** chưa
  đổi. Khi so hồi quy thật, bundle mới; cố định browser, font, scale, props và
  mốc. `--compare` từ chối manifest không tương thích hoặc thiếu hash khung;
  PNG đổi chỉ là tín hiệu cần xem, không tự diễn giải nguyên nhân. Nếu đổi
  khung thiết kế/timing có chủ đích, so ảnh trực quan chứ không đòi hash trùng.
- `check-captions` phát hiện cue sai thời gian, chồng lấn hoặc không chiếm frame
  nào. Số ký tự là ngưỡng biên tập, không thay phép đo độ rộng hoặc đối chiếu
  với bản thu. Chỉ import module `story.ts` tin cậy; bản JSON chỉ được đọc.
- G8 với tập mới Dã Sử Quán: kiểm **Giọng kể AI** khớp câu công bố trong
  **Mô tả YouTube**. Tách riêng quyết định **Công bố AI** trong YouTube Studio:
  người đăng đối chiếu [tiêu chí hiện hành](youtube-policy.md#3-công-bố-nội-dung-ai-ai-use-trong-youtube-studio)
  trên bản cuối và xác nhận Có/Không; mô tả không thay cho khai báo bắt buộc.
- `shot-variety.py` cần Pillow; nó so ảnh đã làm mờ của vùng trên phụ đề nên
  chớp mắt hay đuôi hổ lay không tính là góc mới, còn zoom nhẹ đôi khi có tính.
  Con số là tín hiệu để xem `variety.jpg`, không thay mắt người. Ngưỡng
  `--same 12` được hiệu chỉnh trên `ChetOTuongLai` (135 mẫu): bắt đúng các
  đoạn giữ khung hai anh em 40 s, đường về 35 s, thẻ số 25 s.
- **Giới hạn của G9 (đo 23/11/2026):** chữ ký ảnh không phân biệt được "cùng
  dàn dựng, người xê dịch" với góc mới. `DemKienMy` đạt 57 bố cục, 4,9/phút,
  không giữ quá 20 s, nhưng khoảng 06:19–08:52 mắt người chỉ thấy vài bố cục
  sân đêm lặp lại. Phép thử màu, độ sáng và đường nét toàn khung đều không
  tách được hai trường hợp. Vì vậy G9 đạt **chưa đủ**: luôn kèm G11.
- G11: `shot-plan` đọc danh sách góc trong `story.ts`, nên cần mỗi góc ghi cỡ
  cảnh (toàn/trung/cận/đặc tả) và góc đặc biệt trong mô tả hình. Lỗi khi một
  bối cảnh kéo dài > 90 s mà < 3 cỡ cảnh hoặc < 2 kiểu góc; nhắc khi một góc giữ
  > 14 s, một góc dùng lại > 3 lần, > 120 s chỉ có máy ngang tầm mắt. Kế hoạch
  > đạt mà ảnh không làm theo (góc "thấp" vẫn ngang tầm mắt) là lỗi G11 phát hiện
  > bằng `plan-sheet.py`.
- G12 cần ffmpeg cục bộ; không có thì ghi "chưa đo". Tăng gain để đạt −14 LUFS
  thường đẩy đỉnh lên trên 0 dBTP, nên kèm limiter. `ChetOTuongLai` bản xuất
  ngày 22/11: −17,6 LUFS, đỉnh −1,6 dBTP, LRA 2,4 LU, tức cần +3,6 dB và limiter.
- G10: chạy cho mọi cảnh có hành động hoặc va chạm, và cho mọi câu đổi chủ ngữ
  sang người/nơi khác. Ghi **cảnh#câu · thấy gì · đạt / cần sửa**.
- Lỗi có sẵn trong baseline: `NhanQua/entry.tsx` TS6133 (`React` không dùng).
  Log 404 `narration.json` chấp nhận được **chỉ với animatic chưa có bản thu**.

## Khung bắt buộc cho G3

1. Câu phụ đề đầu tiên của cảnh có lời kể đầu tiên (cỡ và vị trí phụ đề).
2. Thẻ tựa khi chữ đã hiện đủ; thẻ kết. Với tập mới Dã Sử Quán, chân cả hai thẻ
   phải đọc trọn “Lịch sử giả tưởng · Sản phẩm sáng tạo của Dã Sử Quán”; không có
   dòng thông tin giọng AI trong khung.
3. Mỗi manh mối hoặc hé lộ trong bảng phân cảnh.
4. Điểm giữa của mỗi lần chuyển sáng ↔ tối.
5. Khung đông nhân vật và đạo cụ nhất (rối hình, chi phí render).
6. Một phụ đề hai dòng trên nền nhiều chi tiết.
7. Khung trước, ngay lúc và sau hành động cầm/đặt/buông đạo cụ chính. Nhìn rõ
   chỗ tay nắm/cán, giá đỡ hoặc mặt tiếp xúc, chân/bóng chạm đất và lớp che.

Khung bắt đầu hiện câu = `fromFrame + ceil(startMs × fps / 1000)`. Dùng mốc
của đúng bản đang kiểm: timeline trong `story.ts` nếu chưa có bản thu, hoặc
`fromFrame` và cue local trong `narration.json` nếu đang có giọng. Ở mỗi điểm
cắt quan trọng, xem một khung trước, ngay điểm cắt và một khung sau.

Ghi **mốc/khung · lỗi thấy được · đạt / cần sửa / chưa kiểm**. G3 chưa đạt nếu
đạo cụ chính lơ lửng không có chủ ý, tay/chân xuyên vật hoặc chữ che manh mối.
Ảnh ổn định ở G4 không chứng minh G3 đạt. Đối chiếu từng khung với câu kể
trong `story.ts` và phân cảnh trong README của tập, không chỉ với phụ đề trên
ảnh. Với hành động tiếp xúc giữa hai nhân vật (vỗ vai, đỡ, kéo), render thêm
một chuỗi 6–8 khung trải suốt câu kể, vì một khung đơn dễ bỏ sót.

Ví dụ: trong cảnh vỗ vai, kiểm hai thân không lồng vào nhau, vai không che
mặt và bàn tay thật sự đặt lên vai. Khi nhặt đá, bóng cho thấy vật ban đầu ở
trên đất, tay nắm rồi mới nâng, lúc rơi có bóng ở điểm chạm. Kiểm cả đuốc
có giá đỡ và gậy có tay nắm; các lỗi này vẫn có thể lặp đúng cùng một hash.

## Thang chấm hình ảnh (người dùng hoặc reviewer chấm 1–5)

| Tiêu chí          | 5 điểm khi                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kể bằng hình      | Manh mối thấy được trước lời giải thích; mỗi khung một ý                                                                                          |
| Khớp lời–hình     | Mỗi câu hành động có thay đổi hình tương ứng; câu về đối tượng khác có hình riêng                                                                 |
| Đa dạng góc máy   | Góc mới mỗi 8–15 s; không bố cục nào giữ > 20 s không chủ ý (G9)                                                                                  |
| Cắt khung         | Không cụt đầu, không nửa chủ thể ở góc, không khung trống dưới câu có nội dung                                                                    |
| Nhịp              | Cắt theo mốc lời kể; giữ khung đủ lâu để đọc; khoảng lặng có chủ ý                                                                                |
| Liên tục          | Hướng nhìn, 180°, nhận diện nhân vật, trạng thái đạo cụ không lệch                                                                                |
| Tiếp xúc          | Tay/chân và đạo cụ có điểm tựa, bóng và lớp che hợp lý qua chuyển động                                                                            |
| Diễn xuất         | Có chuẩn bị, trễ giữa bộ phận, lắng sau dừng; người nói mấp máy miệng hoặc được giấu mặt; người nghe phản ứng ([motion-acting](motion-acting.md)) |
| Dàn dựng          | Không chuỗi dàn hàng ngang; góc kế hoạch được dựng thật trên ảnh (G11)                                                                            |
| Ánh sáng và màu   | Đúng bảng màu của hồ sơ; silhouette rõ ở ảnh xám; màu nhấn dùng tiết chế                                                                          |
| Chữ               | Phụ đề đạt G2, không che manh mối; chữ trong cảnh ngắn, trong vùng an toàn                                                                        |
| Âm thanh          | Lời kể rõ, nhạc giảm khi có lời, hiệu ứng đúng khung hành động                                                                                    |
| Tái sử dụng       | Không có bản sao component; phần mới nằm trong `lib/`, đã ghi danh mục                                                                            |
| Độc đáo           | Cốt truyện, kết cục và ít nhất một hình ảnh/cơ chế kể mới so với 3 tập gần nhất                                                                   |
| An toàn phát hành | Không hình đồ họa; 15 s đầu và thumbnail sạch; hồ sơ phát hành đúng với phim                                                                      |

Giao khi mọi tiêu chí áp dụng ≥ 3 và điểm trung bình ≥ 4. Animatic chưa có
tiếng thì ghi âm thanh là chưa kiểm, không báo bản giao đã đạt.

## Definition of Done

- [ ] README của tập có bảng phân cảnh và bảng quyết định tái dùng (file#symbol thật).
- [ ] G1–G4 đạt; G5 đạt nếu có sửa code dùng chung (và đã được duyệt).
- [ ] G6: đã phát toàn phim trong Studio; gửi người dùng đúng URL CLI in ra.
- [ ] G7 đạt; danh mục có mục cho mọi component mới.
- [ ] G8 đạt nếu tập sẽ đăng YouTube: hồ sơ phát hành đủ, mọi mốc rủi ro đã xem.
- [ ] G9, G10, G11 đạt, hoặc mọi ngoại lệ có lý do trong README.
- [ ] G12 đạt trên bản xuất sẽ đăng (hoặc ghi "chưa đo" nếu chưa xuất).
- [ ] G13 đạt; sổ cái series trong README đã cập nhật.
- [ ] Không gọi API tính phí khi chưa được cho phép; không có khóa trong bundle hay public dir.
- [ ] Bản tóm tắt bàn giao: dùng lại / mở rộng / tạo mới, kết quả các cổng,
      mốc chính sách cần người xem lại, giới hạn còn lại.
