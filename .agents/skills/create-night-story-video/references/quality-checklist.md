# Cổng chất lượng trước khi giao

Chạy từ gốc repo trừ khi ghi khác. Dùng công cụ và tài nguyên cục bộ đã có;
không tự cài dependency, tải browser hoặc gọi API tính phí. Thay `<Series>`,
`<slug>`, `<Comp>` theo tập. Với tác vụ chỉ lập kế hoạch, liệt kê cổng cần chạy
và ghi rõ chưa kiểm, thay vì chạy đủ quy trình dựng phim.

## Các cổng

| Cổng | Kiểm tra              | Lệnh                                                                                                                                                                                                                   | Đạt khi                                                        |
| ---- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| G1   | Kiểu và định dạng     | `bunx --no-install tsc -p packages/example/tsconfig.json --noEmit`; từ `packages/example`: `bunx --no-install oxfmt --check src/<Series>`                                                                              | Không lỗi mới so với baseline; định dạng sạch                  |
| G2   | Phụ đề                | `bun .agents/skills/create-night-story-video/scripts/check-captions.mjs packages/example/src/<Series>/story.ts`; sau khi có giọng, chạy lại với `out/<slug>/public/<slug>/narration.json`                              | 0 lỗi; cảnh báo đã xem và giải trình                           |
| G3   | Khung hình ở bản giao | `node .agents/skills/create-night-story-video/scripts/render-keyframes.mjs --entry packages/example/src/<Series>/entry.tsx --comp <Comp> --public-dir out/<slug>/public --frames <danh sách> --scale 1.875 --repeat 2` | Đã xem `index.html`; bố cục, phụ đề, manh mối và thẻ chữ đúng  |
| G4   | Tất định              | Cùng lệnh G3 (`--repeat 2`)                                                                                                                                                                                            | Mọi khung giống nhau giữa hai lần render                       |
| G5   | Hồi quy phim cũ       | Khi sửa code dùng chung: chạy G3 cho từng phim bị ảnh hưởng trước khi sửa, sau đó chạy lại với `--compare <thư mục lần trước>`                                                                                         | Không có khung đổi ngoài dự kiến                               |
| G6   | Phát trong Studio     | Mở entry theo [bản thiết kế](episode-blueprint.md#tài-nguyên-và-studio), phát và tua quanh các lần cắt, xem hết bản sắp giao                                                                                           | Không lỗi ngoài dự kiến; nghe rõ lời, tiếng và phụ đề đúng chỗ |
| G7   | Skill và danh mục     | `node .agents/skills/create-night-story-video/scripts/audit-skill.mjs --no-bench`                                                                                                                                      | 0 liên kết hỏng, 0 symbol mất; component mới đã có mục         |
| G8   | Phát hành YouTube     | `bun .agents/skills/create-night-story-video/scripts/check-release.mjs packages/example/src/<Series>/README.md --story <story.ts hoặc narration.json>`                                                                 | Hồ sơ đủ, 0 lỗi; đã xem trong phim mọi mốc công cụ nêu         |
| G9   | Đa dạng góc máy       | G3 với `--auto <thời lượng giây / 5> --scale 1 --out <dir mới>`, rồi `python -X utf8 .agents/skills/create-night-story-video/scripts/shot-variety.py <dir>`                                                            | Không bố cục nào giữ > 20 s hoặc chiếm > 12% thời lượng mà không có lý do ghi trong README; đã xem `variety.jpg` |
| G10  | Khớp lời–hình         | `bun .agents/skills/create-night-story-video/scripts/cue-frames.mjs <story.ts hoặc narration.json> --list [--scene id,…]` → đưa vào `render-keyframes --frames`                                                       | Mọi câu có hành động thấy được: khung giữa câu cho thấy đúng hành động/hậu quả và đúng chủ ngữ |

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
- `shot-variety.py` cần Pillow; nó so ảnh đã làm mờ của vùng trên phụ đề nên
  chớp mắt hay đuôi hổ lay không tính là góc mới, còn zoom nhẹ đôi khi có tính.
  Con số là tín hiệu để xem `variety.jpg`, không thay mắt người. Ngưỡng
  `--same 12` được hiệu chỉnh trên `ChetOTuongLai` (135 mẫu): bắt đúng các
  đoạn giữ khung hai anh em 40 s, đường về 35 s, thẻ số 25 s.
- G10: chạy cho mọi cảnh có hành động hoặc va chạm, và cho mọi câu đổi chủ ngữ
  sang người/nơi khác. Ghi **cảnh#câu · thấy gì · đạt / cần sửa**.
- Lỗi có sẵn trong baseline: `NhanQua/entry.tsx` TS6133 (`React` không dùng).
  Log 404 `narration.json` chấp nhận được **chỉ với animatic chưa có bản thu**.

## Khung bắt buộc cho G3

1. Câu phụ đề đầu tiên của cảnh có lời kể đầu tiên (cỡ và vị trí phụ đề).
2. Thẻ tựa khi chữ đã hiện đủ; thẻ kết.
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

| Tiêu chí          | 5 điểm khi                                                                      |
| ----------------- | ------------------------------------------------------------------------------- |
| Kể bằng hình      | Manh mối thấy được trước lời giải thích; mỗi khung một ý                        |
| Khớp lời–hình     | Mỗi câu hành động có thay đổi hình tương ứng; câu về đối tượng khác có hình riêng |
| Đa dạng góc máy   | Góc mới mỗi 8–15 s; không bố cục nào giữ > 20 s không chủ ý (G9)                |
| Cắt khung         | Không cụt đầu, không nửa chủ thể ở góc, không khung trống dưới câu có nội dung  |
| Nhịp              | Cắt theo mốc lời kể; giữ khung đủ lâu để đọc; khoảng lặng có chủ ý              |
| Liên tục          | Hướng nhìn, 180°, nhận diện nhân vật, trạng thái đạo cụ không lệch              |
| Tiếp xúc          | Tay/chân và đạo cụ có điểm tựa, bóng và lớp che hợp lý qua chuyển động          |
| Ánh sáng và màu   | Đúng bảng màu của hồ sơ; silhouette rõ ở ảnh xám; màu nhấn dùng tiết chế        |
| Chữ               | Phụ đề đạt G2, không che manh mối; chữ trong cảnh ngắn, trong vùng an toàn      |
| Âm thanh          | Lời kể rõ, nhạc giảm khi có lời, hiệu ứng đúng khung hành động                  |
| Tái sử dụng       | Không có bản sao component; phần mới nằm trong `lib/`, đã ghi danh mục          |
| Độc đáo           | Cốt truyện, kết cục và ít nhất một hình ảnh/cơ chế kể mới so với 3 tập gần nhất |
| An toàn phát hành | Không hình đồ họa; 15 s đầu và thumbnail sạch; hồ sơ phát hành đúng với phim    |

Giao khi mọi tiêu chí áp dụng ≥ 3 và điểm trung bình ≥ 4. Animatic chưa có
tiếng thì ghi âm thanh là chưa kiểm, không báo bản giao đã đạt.

## Definition of Done

- [ ] README của tập có bảng phân cảnh và bảng quyết định tái dùng (file#symbol thật).
- [ ] G1–G4 đạt; G5 đạt nếu có sửa code dùng chung (và đã được duyệt).
- [ ] G6: đã phát toàn phim trong Studio; gửi người dùng đúng URL CLI in ra.
- [ ] G7 đạt; danh mục có mục cho mọi component mới.
- [ ] G8 đạt nếu tập sẽ đăng YouTube: hồ sơ phát hành đủ, mọi mốc rủi ro đã xem.
- [ ] G9 và G10 đạt, hoặc mọi ngoại lệ có lý do trong README.
- [ ] Không gọi API tính phí khi chưa được cho phép; không có khóa trong bundle hay public dir.
- [ ] Bản tóm tắt bàn giao: dùng lại / mở rộng / tạo mới, kết quả các cổng,
      mốc chính sách cần người xem lại, giới hạn còn lại.
