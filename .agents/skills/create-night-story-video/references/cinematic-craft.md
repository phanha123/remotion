# Ngữ pháp điện ảnh cho hoạt hình 2D trong Remotion

Quy tắc chung cho mọi series; hồ sơ phong cách có thể siết chặt hơn. Mỗi quy
tắc đi kèm cách làm bằng component có sẵn.

## 1. Kể bằng hình

- Mỗi khung chỉ một ý. Mỗi dòng trong bảng phân cảnh phải trả lời được câu
  "người xem thấy gì mới?"; không trả lời được thì gộp hoặc bỏ.
- Với cú hé lộ cần khán giả tự nhận ra, thử cho manh mối đi trước lời giải
  thích khoảng 1 s. Điều chỉnh theo animatic thay vì áp lên mọi cảnh.
- Cho thấy hệ quả thay vì kể lại: cửa khép, đèn tắt, một đốt xương thừa.

## 2. Cỡ cảnh, góc và nhịp cắt

- Vào bối cảnh mới bằng toàn cảnh xác lập, rồi trung cảnh, rồi cận vào chi
  tiết. Đổi cỡ cảnh khi cắt; hai khung cùng cỡ, cùng góc nối nhau sẽ bị giật.
- Cắt theo mốc lời kể (đầu câu: `useSceneClock(scene).at(i)`, `cueFrame`) hoặc
  theo hành động, không cắt giữa một cụm từ.
- Mốc nháp: giữ khung cần quan sát khoảng 2 s trở lên; thẻ chữ độc lập có thể
  ước lượng `(số ký tự / 12) + 1` giây. Cắt ngắn hơn nếu hành động và âm thanh
  đòi hỏi, miễn người xem vẫn hiểu được thông tin ở tốc độ phát thật.
- Cắt thẳng là mặc định. Fade 6–12 khung cho hồi tưởng, tựa và đổi ánh sáng.
  Tránh hiệu ứng chuyển cảnh phô diễn (cube, flip) trong các phong cách này.

## 2a. Danh sách góc máy và chống slideshow

Phim kể bằng lời rất dễ thành "ảnh minh họa + giọng đọc". Với hoạt hình code,
cách rẻ nhất để giữ người xem (và tránh bị YouTube coi là slideshow) là đổi
hình theo nhịp câu kể, không phải theo nhịp cảnh.

- **Ngân sách:** trung bình một góc máy mới (hoặc thay đổi bố cục rõ: đổi cỡ
  cảnh, đổi trục, nhân vật vào/ra, đạo cụ đổi trạng thái) mỗi **8–15 s** lời
  kể. Một bố cục không giữ quá **~20 s liên tục** trừ khi có chủ ý (khoảng
  lặng, thẻ chữ) và README ghi lý do. Zoom/pan nhẹ trên cùng một khung **không**
  tính là góc mới.
- **Mỗi cảnh ≥ 2 góc**, cảnh trên 30 s ≥ 3 góc: thường là toàn xác lập → trung
  hai người → cận chi tiết/phản ứng. Cảnh đối thoại dùng over-shoulder hoặc cận
  luân phiên, giữ 180°.
- **Câu kể có động từ hành động → hình phải đổi đúng câu đó.** Ghi vào phân
  cảnh "câu i → thay đổi hình". Nhân vật nói/nghĩ → đổi `mood`, hướng nhìn,
  tay; không giữ một `mood` suốt nhiều phút.
- **Cảnh dài một bối cảnh** (phòng lab, khoảng rừng): chia thành các nhịp nhỏ
  có góc riêng: cận màn hình, cận tay, góc từ sau lưng, tiền cảnh là cửa/thân
  cây, góc thấp lên lõi năng lượng, góc nhìn của con thú. Dùng lại cùng bộ vẽ,
  chỉ đổi camera và lớp tiền cảnh: rẻ mà vẫn đa dạng.
- **Hành động bị giấu vẫn phải có hình.** Khi né bạo lực đồ họa, thay bằng
  một hình đại diện có chuyển động: lá bung, chim vụt, bóng đổ lên thân cây,
  máy quay rung một nhịp, vật rơi, rồi cắt sang hậu quả không đồ họa (nhân vật
  ngồi dựa gốc cây ôm sườn). Giữ nguyên khung bình yên trong lúc lời kể tả va
  chạm là lỗi kể chuyện, không phải "an toàn".
- **Hình phải khớp chủ ngữ của câu.** Câu nói về phe khác, nơi khác, thời khác
  (ví dụ "Ngoài Bắc, họ Trịnh…") cần hình của chính đối tượng đó (bản đồ, cờ,
  bóng quân, biểu tượng), không dùng lại bóng của nhân vật chính.
- Kiểm bằng `shot-variety.py` (G9) và khung giữa câu (G10) trong
  [cổng chất lượng](quality-checklist.md).

## 3. Liên tục

- Quy tắc 180°: trong một cảnh, nhân vật bên trái nhìn sang phải thì giữ như
  vậy qua các cú cắt (`InkFigure.facing`, `TigerIllustration.facing`).
- Hướng nhìn: nhân vật nhìn vào manh mối hoặc vào nhau, và khớp qua cú cắt.
- Nhận diện: một `FigureLook` cho mỗi nhân vật; trạng thái đạo cụ (đèn sáng
  hay tắt, số đốt xương) liên tục giữa các khung.
- Nguồn sáng đứng yên theo vật đỡ hoặc đi theo vật/người mang nó.

### Điểm tựa và tiếp xúc

- Vẽ rõ cái đỡ vật: tay nắm cán đuốc, giá treo, đĩa dầu đặt trên mặt phẳng.
  Bấc của `LanternGlow` là điểm neo ánh sáng, không phải chỗ tay cầm. Nếu vẽ
  đèn lồng, phối với vỏ/tay cầm riêng của cảnh thay vì làm lại ngọn lửa và quầng.
- Dùng một điểm nắm làm nguồn chung cho `InkFigure.hands` và vị trí đạo cụ;
  đổi từ tọa độ nhân vật sang tọa độ cảnh có tính `scale`, `facing` và
  `look.build`. Bàn chân, bóng tiếp xúc và mặt đất cùng cao độ ở pha trụ.
- Kiểm lớp che: bàn tay vòng qua cán; bàn chân không xuyên tấm da hay chìm
  qua bậc đá. Xem trước/lúc/sau khi nắm, đặt, buông hoặc dừng. Vật chỉ được
  lơ lửng nếu có chủ ý và khung hình cho người xem hiểu điều đó.
- Hai nhân vật chạm nhau (vỗ vai, đỡ, kéo tay): người đi tới phải **dừng ở
  khoảng cách một cánh tay**, rồi mới đưa tay bằng `hands` tới đúng vai/tay
  người kia. Không để thân lồng vào nhau hay vai che mặt người đối diện.

## 3a. Cắt khung chủ thể

- Chừa khoảng trên đầu (headroom): đỉnh đầu/búi tóc cách mép trên ≥ 4% (~24
  px) ở trung và toàn cảnh. Ở cận cảnh, nếu cắt thì cắt ở trán, không cắt ngang
  cằm, cổ tay, đầu gối hay mắt cá.
- Chủ thể chỉ được thò một phần qua mép khung khi đang **vào/ra** khung hoặc
  khi đó là ý đồ (rình rập) và có đủ phần nhận ra được (mắt + mõm của con hổ).
  Một mẩu thân hay nửa cái đầu đứng yên ở góc khung đọc như lỗi bố cục.
- Primitive có "thân giả" phía dưới (ví dụ `TigerIllustration` pose
  `portrait`: một khối hình thang dưới mặt) phải đặt sao cho khối đó chạy ra
  ngoài mép dưới hoặc bị tiền cảnh che; nếu không, nó đọc như "đầu đặt trên
  hộp".
- Không để khung gần trống (chỉ vài đường tròn, nền phẳng) dưới một câu kể có
  nội dung. Thẻ thông tin cũng cần chủ thể: số liệu, biểu tượng, hình người.
- Kiểm ở cỡ phát nhỏ (điện thoại) và ở ảnh xám: chủ thể vẫn nhận ra được.

## 4. Chiều sâu

- Khi cần chiều sâu, chia nền, trung cảnh và tiền cảnh. Parallax có thể dùng
  hệ số: nền ×0,1–0,2, giữa khoảng ×0,4, tiền cảnh ×1.
- Phối cảnh khí quyển: lớp càng xa càng sáng và ít tương phản.
- Dùng tiền cảnh làm khung viền chủ thể (thân cây, mép cửa, bóng lá).

## 5. Chuyển động

- Chuyển động hữu cơ đều có easing (`ease` trong `art.tsx`, `Easing.inOut`);
  tuyến tính chỉ cho máy móc (kim đồng hồ, băng chuyền).
- Hành động nhân vật có chuẩn bị và dừng lại, ở mức nhỏ (5–10% biên độ).
- Chuyển động phụ phải tất định: `noise2D(seed, i, seconds * tốc_độ)` từ
  `@remotion/noise` cho lửa, sương, lá; không dùng `Math.random`.
- Giữ "sự sống khi đứng yên": thở, chớp mắt (`InkFigure` có sẵn), lửa lay.
- Tùy chọn "vẽ hai khung một" cho cảm giác vẽ tay:
  `seconds = Math.floor(frame / 2) * 2 / fps`. Hồ sơ phong cách quyết định;
  không trộn hai kiểu trong cùng một khung.

## 6. Ánh sáng và màu

- Ánh sáng kể chuyện: vùng sáng cục bộ có nguồn trong cảnh (radialGradient +
  `mixBlendMode` screen/soft-light); bóng đổ ngược phía nguồn sáng.
- Lên bảng màu cho từng hồi (ấm → lạnh → ấm) trước khi vẽ chi tiết.
- Xem một khung ở ảnh xám và ở cỡ phát nhỏ: silhouette phải tách khỏi nền,
  kể cả cảnh tối. Kiểm độ tương phản của chữ lên nền sáng nhất có thể xuất hiện.
- Màu nhấn (đỏ cảnh báo) dành cho điểm bất thường, hiếm thì mới có sức nặng.

## 7. Bố cục và vùng an toàn (khung 1024×576)

- Khi bật phụ đề, giữ manh mối phía trên y ≈ 470: hai dòng phụ đề chiếm khoảng
  90 px tính từ đáy.
- Chữ trong cảnh cách mép ≥ 5% (khoảng 51 px ngang, 29 px dọc).
- Đặt chủ thể theo một phần ba; chừa khoảng trống về phía nhân vật nhìn.

## 8. Âm thanh trong ngữ pháp hình

- Thử khoảng lặng 0,5 s trước một hé lộ nếu giúp điểm cắt nổi bật.
- Âm thanh có thể đi trước hình 4–8 khung (J-cut) để kéo chú ý; tiếng va
  chạm rơi đúng khung hành động.
- Nhạc nền giảm khi có lời kể (thử ×0,5 rồi nghe trên loa nhỏ và tai nghe).
  Foley không che âm tiết quan trọng; kiểm peak không clipping với bản mix thực.

## 9. Sáng tạo giữa các tập

Series cần nhận diện chung nhưng mỗi tập phải đáng xem riêng. Đây vừa là chất
lượng, vừa là điều kiện để YouTube không coi kênh là "làm từ một khuôn".

- Giữ: nhân vật (`FigureLook`), bảng màu series, phong cách thẻ tựa, giọng kể.
- Đổi mỗi tập: mâu thuẫn trung tâm, kết cục, bối cảnh chính, kiểu manh mối,
  ít nhất một hình ảnh chủ đạo chưa từng dùng (một góc máy, một vật kể chuyện,
  một cách chuyển cảnh có ý nghĩa).
- Tránh mô-típ lặp lại không phát triển: cùng một kiểu hù, cùng một kiểu thắng
  thú dữ, cùng câu kết. Nếu lặp có chủ đích (callback), cho nó ý nghĩa mới.
- Viết mục **Khác biệt với các tập trước** trong hồ sơ phát hành ngay từ brief,
  không phải lúc giao.

## 10. Chi phí render

- Đo ngày 22/11/2026 (`render-keyframes`): khoảng 0,5–0,8 s/khung ở 1024×576 và
  0,5–1,2 s/khung ở 1080p với cảnh Tây Sơn. Một phim 10 phút ở 24 fps có
  14 400 khung; render thật chạy song song, nhưng hãy đo keyframe trước khi
  thêm hiệu ứng nặng.
- Mỗi cảnh một `InkStage`; không lồng filter SVG; tính sẵn hình học tĩnh (đường
  path không phụ thuộc thời gian) ở cấp module thay vì trong mỗi khung.
