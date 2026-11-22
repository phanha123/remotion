# Hồ sơ phong cách: Dư một đốt xương (truyện ma đêm khuya)

Phong cách mặc định của skill. Mọi hồ sơ series dùng cùng 9 mục dưới đây để
agent so sánh và chuyển đổi nhanh.

## 1. Tham chiếu và phạm vi

[Bản dựng DuMotDotXuong](../../../../../packages/example/src/DuMotDotXuong/README.md):
1024×576, 24 fps, 13:16.583, 61 cảnh. Phần lớn là hình mẫu đã tách lớp; chỉ
[đoạn mở](../../../../../packages/example/src/DuMotDotXuong/Opening.tsx) dựng
lại bằng SVG. Hồ sơ này mô tả cách kể, không phải kịch bản hay khuôn thời
lượng. Không cần MP4 nguồn; nếu xem được tư liệu mới, xem khung đầu, giữa,
cuối và ghi lại tỷ lệ, fps, vị trí chữ, nhịp cắt.

Bản dựng này lấy hình từ video của người khác: **chỉ để học, không đăng**,
không bê hình, lời, phụ đề hay cấu trúc cảnh vào tập mới. Học cách kể, rồi
viết câu chuyện, hình và lời của riêng mình.

## 2. Nhịp và cấu trúc

| Mốc mẫu     | Điều cần học                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| 00:00–00:11 | Manh mối trước, lời giải thích sau: xương hiện từng đốt, số vàng 28 thành 29 đỏ, khoanh phần sai.        |
| 00:11–00:27 | Cận mặt tròn viền tối, mắt và miệng đổi trạng thái; giữ đủ lâu để đọc lời dặn rồi cắt sang đạo cụ.       |
| 00:27–00:36 | Tựa serif màu ngà trên nền gần đen, dòng phụ đỏ trầm. Tựa theo câu chuyện mới, không bê nhãn kênh.       |
| 00:36–01:15 | Gò mộ nhìn ngang bằng hình phẳng: trời, mây, hàng cây, bia. Giới thiệu địa điểm trước khi vào cảnh tối.  |
| Từ 02:39    | Mặt cắt huyệt, đèn vàng cục bộ, đất tối. Cắt giữa nhân vật, sơ đồ và manh mối lặp lại ở trạng thái khác. |
| 12:58–hết   | Thẻ kết tối, chữ ngà; câu hỏi hiện từng bước, chừa chỗ cho lời kể và khoảng lặng.                        |

Cấu trúc gợi ý: móc manh mối (≤ 15 s) → tựa → bối cảnh và luật lệ → đêm
thực hiện → bất thường lặp lại theo cấp tăng → hé lộ → dư âm → câu hỏi kết.
Đây là điểm xuất phát, không phải công thức: nếu nhiều tập cùng một dàn ý và
cùng kiểu kết, kênh dễ bị coi là "làm từ một khuôn". Đổi điểm nhìn, luật lệ,
loại manh mối và kết cục giữa các tập.

## 3. Hình

- Đồ họa phẳng, silhouette rõ, viền nâu gần đen; giữ tóc, áo, dấu hiệu riêng
  của nhân vật giống nhau ở cận và toàn (một `FigureLook` cho mỗi người).
- Tránh gradient neon, khối 3D bóng, nhiễu VHS nếu brief không yêu cầu.

| Token       | Mã        | Vai trò                                            |
| ----------- | --------- | -------------------------------------------------- |
| `nauDen`    | `#15110d` | Nền đêm, viền                                      |
| `nauDat`    | `#43311f` | Đất, gỗ, nền thẻ tối                               |
| `xanhLa`    | `#3a6035` | Lá, cây, cỏ gò mộ                                  |
| `nga`       | `#ede5ce` | Chữ tựa, thẻ trong cảnh                            |
| `vangAm`    | `#f1d082` | Đèn, số đếm bình thường                            |
| `doCanhBao` | `#e5503b` | Chỉ cho điểm bất thường; tối đa một vùng mỗi khung |
| `xuong`     | `#bbae8e` | Xương, giấy cũ (viền `#221e14`)                    |

## 4. Chuyển động và máy quay

- Tách chuyển động kể chuyện (thiếu/thừa vật, đưa vật vào vùng sáng, lật tay,
  mở hộp) với chuyển động phụ (mây trôi, đèn lay, chớp mắt). Chuyển động phụ
  dùng `@remotion/noise` có seed, không dùng `Math.random`.
- Máy quay đứng yên khi người xem cần đếm hoặc đọc; không zoom thay cho hành
  động; giữ dáng hoặc để khoảng lặng có chủ ý.
- Cắt thẳng là chính; fade ngắn (6–12 khung) cho hồi tưởng, tựa, ánh đèn.
- Không dùng gore thay cho manh mối. Xương, hài cốt, mộ vẽ phẳng và sạch như
  đồ vật trong truyện; không vẽ xác chưa khâm liệm, thịt thối, nội tạng.
  Khoảnh khắc chết hay bị thương cắt ra ngoài khung, cho thấy hệ quả gián tiếp
  (đèn tắt, cửa khép). Giữ được quảng cáo theo
  [chính sách YouTube](../youtube-policy.md#23-kinh-dị-và-bạo-lực-tạo-sợ-hãi-mà-vẫn-giữ-được-quảng-cáo).

## 5. Chữ

- Phụ đề: `StorySubtitle`, sans-serif đủ dấu, sáng, giữa đáy, nền đen bán
  trong; 24/33 px, đáy cách 22 px ở 576p. Ngắt theo ý, tránh che đạo cụ.
- Thẻ trong cảnh: nền kem viền mảnh, chữ ngắn. Tựa và số dùng serif.
- Tách dữ liệu chữ khỏi hình; tôn trọng yêu cầu "không chữ".

## 6. Âm thanh

- Lời kể tiếng Việt dẫn nhịp; giữ giọng và vùng miền người dùng chọn, mẫu chỉ
  gợi ý tiết tấu, không bắt chước giọng cá nhân.
- Nhạc nền nhỏ hơn lời kể (khoảng ×0,5 khi có lời); khoảng lặng hoặc một âm
  nhẹ ngay trước manh mối.

## 7. Nên / không nên

| Nên                                                | Không nên                                  |
| -------------------------------------------------- | ------------------------------------------ |
| Cho thấy vật bất thường trước khi lời kể nói ra    | Giải thích xong mới cho xem                |
| Lặp lại manh mối ở trạng thái khác để tăng cấp     | Thêm hù dọa bất ngờ không gắn với manh mối |
| Giữ khung tối, ánh sáng cục bộ có nguồn trong cảnh | Tối đều cả khung khiến mất silhouette      |
| Câu hỏi kết mở, hiện từng dòng                     | Bê lời kể, phụ đề, nhãn kênh của phim mẫu  |

## 8. Chỉ tiêu đo được

- Phụ đề (`check-captions`): 0 lỗi; ≤ 2 dòng; ≤ 55 ký tự/dòng (lỗi > 70);
  ≤ 20 ký tự/giây (nghiêm ngặt 17); mỗi câu ≥ 0,83 s.
- Manh mối xuất hiện ít nhất 1 s trước câu lời kể nhắc tới nó.
- Thẻ chữ giữ ít nhất (số ký tự / 12) + 1 giây.
- Tối đa một vùng `doCanhBao` mỗi khung.
- Keyframe ở `--scale=1.875` sạch: không chữ tràn, không phụ đề che manh mối.

## 9. Component phù hợp và khoảng trống

Dùng được ngay: `InkStage` (tối mép, vân), `StoryCaptionTrack`, `InkFigure` +
`Limb`, `LanternGlow` (đĩa dầu, đuốc, quầng sáng ấm có nguồn), mẫu đồng hồ cảnh
`useSceneClock`/`range`/`ease` (chép vào `art.tsx` của tập). `Sky` có chim bay
cả khi `night`, chỉ hợp cảnh chạng vạng. Khoảng trống: trời đêm không chim, gò
mộ, bia, đèn lồng có vỏ che, sương, mưa, mặt cắt huyệt, cận mặt, thẻ câu hỏi,
dãy đếm vật. Xem
[danh mục](../component-catalog.md#khoảng-trống-đã-biết).
