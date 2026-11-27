# Hồ sơ phong cách: Tây Sơn (lịch sử giả tưởng) · Dã Sử Quán

Hồ sơ hình ảnh cho lịch sử giả tưởng về Tây Sơn. Bản dựng `ChetOTuongLai`
đã được gỡ để làm lại. Xem các bài học ở §11 trước khi dựng bản mới.

## 1. Tham chiếu và phạm vi

- Khung thiết kế 1024×576 @ 24, cast `grounded`; xuất 1080p bằng
  `--scale=1.875`.
- Lịch sử giả tưởng, không phải phim tư liệu: thẻ tựa ghi "LỊCH SỬ GIẢ TƯỞNG",
  bản đồ ghi không theo tỷ lệ. Giằng co thể hiện bằng bóng, lá, âm thanh,
  khoảng lặng; không cận thương tích.

## 2. Nhịp và cấu trúc

Mở bằng một manh mối, giữ khoảng lặng sau cao trào và dùng nhạc nền để nối
các hồi. Mỗi chương đổi mâu thuẫn trung tâm, kết cục và cơ chế kể (ví dụ mưu
trí thay đối đầu, một nhân vật khác dẫn chuyện, một bối cảnh chưa có). Có thể
giữ nhận diện nhân vật và phong cách thẻ tựa giữa các chương.

## 3. Hình

| Token / nguồn | Mã                              | Vai trò                            |
| ------------- | ------------------------------- | ---------------------------------- |
| `ivory`       | `#f0dfb5`                       | Chữ tựa, nhãn                      |
| `copper`      | `#cb9b5d`                       | Viền nhãn địa điểm, kicker thẻ tựa |
| `corePalette` | `#63d6ca`, `#71b8b1`, `#ecfff1` | Lõi năng lượng, tín hiệu giả tưởng |
| Phòng lõi     | đỏ gạch, xanh lạnh              | Bối cảnh tương lai                 |
| Rừng          | xanh rêu, vệt nắng vàng         | Nền rừng và tiền cảnh              |
| Kiên Mỹ       | đất đỏ, hồng tro                | Triền đồi, làng xa                 |

Dàn nhân vật tham khảo (giữ nhận diện nhất quán giữa các cảnh):
Trần Phong (áo lab), trợ lý (mũ trùm), Hồ Thơm (búi tóc, áo ngắn, dải vải),
Hồ Nhạc (áo dài, râu, dáng lớn), Hồ Lữ (đầu cạo, dáng nhỏ).

## 4. Chuyển động và máy quay

- Cảnh bọc `CastMotion` `grounded`.
- Hành động neo vào câu lời kể bằng `useSceneClock(scene).at(i)`; giữ khung yên
  ở câu quyết định.
- Đạo cụ có điểm nắm chung với tay: hòn đá, đòn gánh hoặc dây treo. Hai nhân
  vật tiếp xúc (vỗ vai) dừng
  cách nhau và đặt tay bằng `hands`, không cho thân lồng vào nhau.

## 5. Chữ

- Phụ đề `StorySubtitle` qua `StoryCaptionTrack`.
- **Mẫu Dã Sử Quán cho tập mới:** Chân thẻ tựa và thẻ kết là một lớp chữ HTML
  riêng, ghi đúng **“Lịch sử giả tưởng · Sản phẩm sáng tạo của Dã Sử Quán”**.
  Không chèn thông tin giọng AI vào hình, phụ đề hay các thẻ chữ. Không cập nhật
  ngược mã hoặc bản xuất của tập đã hoàn thành.
- Sinh mẫu bằng `new-episode.mjs --profile da-su-quan` (thêm `--series
"Tây Sơn Nam Thiên Nhất Đế"` để hiện tên series), theo [bản thiết kế](../episode-blueprint.md#cây-thư-mục).
  Chữ dài hơn dòng cũ; khi kiểm G3 của tập mới, kiểm trọn dòng, tương phản
  và lề an toàn ở cả hai thẻ.
- Nhãn địa điểm góc trên trái khi chuyển bối cảnh; `InstrumentReadout` chỉ cho chi
  tiết người xem phải đọc nhanh. Lời chào, cân nặng con hổ, mất dữ liệu… để ở
  phụ đề, không làm bảng nổi.
- Mốc năm, tên nhân vật, số lịch sử dùng chữ serif, không dùng kiểu
  cảnh báo.
- Font tham khảo: Cambria (serif), Segoe UI (sans), Bahnschrift (màn hình): font
  hệ thống Windows, cần kiểm giấy phép trước khi kiếm tiền.

## 6. Âm thanh

- Tạo nhạc và hiệu ứng gốc offline; ghi nguồn trong README của tập.
- Nhạc giảm khi có lời kể; tựa và thẻ kết không có lời kể.
- Định hướng giọng: nam, trầm ấm, giọng Bắc. Xin duyệt mẫu cho tập mới.
- Nếu dùng giọng AI trong bản đăng, đưa câu **“Video sử dụng giọng kể tổng hợp
  bằng AI.”** vào mô tả YouTube và lưu nguồn/giấy phép trong hồ sơ. Khai báo
  **Sử dụng AI** trong YouTube Studio là một bước riêng, theo [hướng dẫn hiện hành](../youtube-policy.md#3-công-bố-nội-dung-ai-ai-use-trong-youtube-studio).

## 7. Nên / không nên

| Nên                                                                  | Không nên                                         |
| -------------------------------------------------------------------- | ------------------------------------------------- |
| Giữ nhận diện nhân vật bằng `FigureLook` nhất quán                   | Đổi màu áo/tóc giữa cận và toàn                   |
| Thông tin khoa học ngắn, biến mất khi hình kể tiếp                   | Bảng số liệu nổi suốt cảnh                        |
| Cắt trước khoảnh khắc thú bị đánh; cho thấy kết quả (tấm da đã cuộn) | Vẽ máu, vết thương của thú, cảnh lột da           |
| Ghi "giả tưởng" ở tựa, mô tả, thẻ tựa                                | Trình bày giả thuyết như sử liệu                  |
| Mỗi chương một mâu thuẫn và kết cục mới                              | Lặp lại "đối đầu thú dữ → thắng" qua nhiều chương |

## 8. Rủi ro chính sách riêng của series

Đối chiếu [chính sách YouTube](../youtube-policy.md):

- **Động vật:** cảnh thú vồ, bị đánh hoặc bị lột da thuộc nhóm bạo lực động
  vật. Cắt trước hình ảnh trực diện, dùng bóng lúc va chạm. Lời kể hoặc phụ
  đề vẫn có thể cần tự đánh giá; xem lại các mốc `check-release` đánh dấu.
- **Nhân vật có thật:** Nguyễn Huệ và anh em họ Hồ là nhân vật lịch sử. Hoạt
  hình phi hiện thực có nhãn giả tưởng là phù hợp; không làm giọng hay hình
  giống như thật.
- **Đối tượng:** có cái chết, thú dữ, thương tích → "Không dành cho trẻ em".

## 9. Chỉ tiêu đo được

- `check-captions`: 0 lỗi, không dòng > 55 ký tự.
- Ở `--scale=1.875`, kiểm chữ tựa và chủ thể không chồng vào nhau; lặp render
  các khung trọng yếu để kiểm tính tất định.

## 10. Component phù hợp và khoảng trống

`InkStage`, `InkFigure`, `Limb`, `CastMotion`, `TigerIllustration`, `OrbitCore`,
`RolledBundle`, `InstrumentReadout`, `LanternGlow`, `StoryCaptionTrack`, `Sky`.
Dựng cục bộ nền rừng nhiều lớp, nhà tranh, bản đồ và thẻ chương.
Xem [danh mục](../component-catalog.md).

## 11. Bài học từ bản xem duyệt `ChetOTuongLai` (22/11/2026)

Xem trên 135 khung lấy mẫu đều và 73 khung dày ở phòng lõi và rừng. Mạnh:
thẻ tựa, match cut bàn tay, hiệu ứng trắng/lỗ sâu, thẻ ba con số, bảng màu
từng hồi rõ. Cần tránh ở tập sau:

| Mốc          | Lỗi                                                                                 | Quy tắc                                                              |
| ------------ | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 00:30–02:34  | Một bố cục phòng lõi + Phong đứng bàn điều khiển, chỉ đổi zoom                      | [§2a](../cinematic-craft.md#2a-danh-sách-góc-máy-và-chống-slideshow) |
| 03:46–07:27  | Khung hai nhân vật + hổ lặp ~25 lần; Hồ Thơm giữ cùng tư thế ngồi thủ và `strained` | §2a: góc nhìn của hổ, cận mắt, tiền cảnh lá, đổi `mood`              |
| 05:57–06:22  | Cú vồ: hổ pose `spring` nằm dẹt sát đất, đọc như trượt chứ không như lao lên        | §2a: góc thấp, hổ rời mặt đất, tiền cảnh lá; cắt trước va chạm       |
| 06:27–06:44  | "Nó chồm dậy… hất văng", "lưng đập vào thân cây" nhưng hình đứng yên                | §2a: hành động bị giấu vẫn phải có hình đại diện                     |
| 04:47, 05:27 | Chân dung hổ thành đầu đặt trên khối nâu                                            | [§3a](../cinematic-craft.md#3a-cắt-khung-chủ-thể)                    |
| 04:50, 05:47 | Đầu Hồ Thơm chạm mép trên; nửa đầu hổ đứng yên ở góc phải                           | §3a                                                                  |
| 08:34        | Khung gần trống (ba vòng tròn) dưới câu "nhớ lịch sử như bản báo cáo"               | §3a                                                                  |
| 09:48        | "Ngoài Bắc, họ Trịnh…" dùng lại bóng ba anh em                                      | §2a: hình phải khớp chủ ngữ                                          |
| 10:44        | "Một tay ôm bên sườn" nhưng hai tay buông                                           | G10 khớp lời–hình                                                    |

Âm thanh của bản này chưa được nghe khi xem duyệt; kiểm riêng ở G6.

## 12. Sổ cái series và bài học từ Chương 01–04 (23/11/2026)

Xem lại MP4 Chương 01 (85 khung mỗi 8 s, đo loudness) và bộ QA 1080p có giọng
của Chương 02–04, cùng `shot-plan`, `shot-variety`, `check-captions`,
`check-release`. Ảnh và số đo ở `out/skill-review/v4/`.

### Sổ cái (cập nhật khi thêm chương; chương mới phải khác ở ≥ 3 cột)

| Chương              | Mâu thuẫn trung tâm        | Cách thắng / kết cục                      | Đối thủ           | Set chính                 | Mô-típ lặp                  |
| ------------------- | -------------------------- | ----------------------------------------- | ----------------- | ------------------------- | --------------------------- |
| 01 Chết ở tương lai | Sống sót trước hổ          | Sức + mẹo, hổ nằm im                      | Thú dữ            | Phòng lõi, rừng           | Bàn tay lớn ×3, bản đồ      |
| 02 Tay không vỡ đá  | Giữ tấm da trước lý trưởng | Màn kịch bóp vỡ đá, đối thủ lùi           | Xã Sừng           | Đường, cổng, sân đêm      | Bàn tay lớn ×6, tấm da      |
| 03 Không bán da hổ  | Tiền hay lòng dân          | Từ chối bảy mươi quan, kết nạp người      | (không trực diện) | Sân, vườn, gian giữa, đèo | Bàn tay lớn ×9, đồng xu     |
| 04 Chợ An Khê       | Cứu bé gái, vào sới        | Đòn bẩy quật Hắc Hùng, có người đồng hành | Hắc Hùng          | Chợ, sới, lò rèn          | Bàn tay lớn ×6, tiếng trống |

Ba trên bốn chương kết thúc bằng **một kỳ tích thể chất của Trần Phong khiến
đối thủ chịu thua**, và tên tập lặp kiểu "Tay Không…", "Một Ngón Tay…". Đó là
dấu hiệu "làm từ một khuôn" mà YouTube nhắm tới ở cấp kênh. Chương 05 nên
đổi kiểu kết (thua một phần, cái giá phải trả, người khác giải quyết), đổi
điểm nhìn, và đổi cấu trúc tên.

### Lỗi lặp qua các chương

| Lỗi                                                          | Bằng chứng                                                                                                       | Quy tắc                                                                              |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Composition 1920×1080 trong khi phụ đề, thẻ chữ dùng px 576p | Ch01 (`ChetOTuongLai`), Ch02 (`DemDauKienMy`); README vẫn ghi 1024×576; MP4 Ch01 có phụ đề ~28 px thay vì ~45 px | Nguyên tắc 4; G7 nay tự dò mọi phim                                                  |
| Kế hoạch ghi góc thấp/qua vai, ảnh vẫn ngang tầm mắt         | Ch02 `yard.greed` "Thấp sát da nhìn lên" (khung 10158), `yard.steps` (10989)                                     | [§2b](../cinematic-craft.md#2b-dựng-góc-máy-trong-tranh-2d-phẳng), G11               |
| Dàn hàng ngang trước cùng phông                              | Ch01 rừng 04:16–10:10; Ch02 sân 06:19–08:52; Ch03 sân 01:12–04:18                                                | §2b chống dàn hàng ngang                                                             |
| Một bối cảnh liền 2–3 phút, ít góc đặc biệt                  | `shot-plan`: Ch02 `home` 104 s, 0 góc đặc biệt; Ch03 `hall` 147 s, 1 kiểu góc                                    | G11                                                                                  |
| Nhân vật chuyển động như rối cắt giấy                        | Không `spring`/`Easing`/noise; 36–55 `Math.sin` mỗi tập; cả khối xoay theo một biến                              | [motion-acting](../motion-acting.md)                                                 |
| Nhân vật nói không mấp máy miệng                             | `InkFigure` không có thuộc tính miệng                                                                            | motion-acting §3 (cần duyệt sửa lib)                                                 |
| Phim import lẫn nhau thành chuỗi                             | Ch02 ← Ch01; Ch03 ← Ch01, 02; Ch04 ← Ch01, 02, 03 (50 dòng)                                                      | [bản thiết kế](../episode-blueprint.md#bộ-dựng-cảnh-dùng-chung-và-cách-nâng-lên-lib) |
| Mix nhỏ                                                      | Ch01 MP4 −17,6 LUFS                                                                                              | G12                                                                                  |

### Điểm mạnh nên giữ

- Hợp đồng `shot(lens, picture, ...lines)` trong `story.ts` (Ch02–04): góc
  máy gắn với câu kể, nên đo và đối chiếu được.
- Khung đôi hai thời đại (Ch01 00:24), bảng màu theo hồi, thẻ tựa có nhãn giả
  tưởng, cắt khớp bàn tay (match cut), va chạm kể qua bóng và hậu quả.
- Độ đa dạng tăng dần: 4,9 → 6,5 → 7,5 bố cục/phút (Ch02 → Ch04); Ch04 có
  9 góc thấp, 4 góc cao trong kế hoạch.
- Phụ đề 0 lỗi ở cả bốn chương; hồ sơ phát hành đủ ở cả bốn.
