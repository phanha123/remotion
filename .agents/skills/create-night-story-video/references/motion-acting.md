# Diễn xuất và chuyển động tự nhiên

Đọc khi dựng cảnh có nhân vật hành động, đối thoại hoặc va chạm. Rút từ bốn
chương Tây Sơn (22–23/11/2026): hình đẹp, bố cục tốt, nhưng nhân vật chuyển
động như con rối cắt giấy. Mã của cả bốn chương không dùng `spring`, `Easing`
hay noise. Hầu hết chuyển động phụ là `Math.sin` (36–55 lần mỗi tập), còn hành
động là cả khối nhân vật `translate/rotate` theo một biến tiến độ, ví dụ
`rotate(${34 * close + 45 * tumble})` ở sới vật Chương 04.

Công cụ dùng chung (tương thích ngược: phim cũ không dùng thì không đổi,
hồi quy 64/64 khung ở bốn chương ngày 24/11/2026):

- [`lib/illustrated-story/motion.ts`](../../../../packages/example/src/lib/illustrated-story/motion.ts):
  `keys`, `lag`, `settle`, `breath`, `movingHold`, `impactHold`, `talk`,
  `speechWindows`, `blinkAt`.
- `InkFigure` thuộc tính `acting` (`FigureActing`): `mouth` 0–1, `headTilt`,
  `lean`, `gaze`, `breath`, `blink`. Bắt đầu từ `neutralActing`.
- [`CameraRig`, `DepthLayer`](../../../../packages/example/src/lib/illustrated-story/CameraRig.tsx):
  đẩy máy, lia, nghiêng, thị sai theo độ sâu.

```tsx
const lines = speechWindows(scene.captions, [1, 3]); // câu người này nói
<InkFigure
	{...pose}
	acting={{
		...neutralActing,
		mouth: talk(t, lines, 1),
		headTilt: lag(s, [[0, 0], [0.9, 4, 'out'], [1.8, 0]], 0.1),
		lean: keys(s, [[0, 0, 'back'], [0.6, -5, 'snap'], [1.4, -2, 'out']]),
		breath: 1 + 0.25 * breath(t, 1),
		blink: blinkAt(t, 1),
	}}
/>
```

Tệp bối cảnh do `new-episode.mjs` sinh ra có sẵn mẫu này.

## 1. Tư thế chính trước, chuyển tiếp sau

- Với mỗi hành động, viết 3–5 **tư thế chính** (key pose) trước khi viết mã:
  chuẩn bị → hành động → tiếp xúc/đỉnh → lắng. Ghi thời điểm của chúng theo
  câu kể (`useSceneClock(scene).at(i)`), không theo số giây cứng.
- Mỗi bộ phận một track `keys()` riêng (thân, đầu, tay gần, tay xa, vật cầm).
  Tránh một biến tiến độ chung cho cả người: đó là nguồn gốc dáng "rối".
- Chọn ease theo ý định, không mặc định: `back` cho chuẩn bị (lùi trước khi đi),
  `snap` cho cú đánh/giật mình, `out` cho dừng lại, `inOut` cho đi lại bình
  thường, `hold` cho giữ dáng. Tuyến tính chỉ cho máy móc.

## 2. Bảng nguyên tắc rút gọn

| Nguyên tắc                       | Trong mã                                                         | Dấu hiệu hỏng khi xem khung                     |
| -------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------- |
| Chuẩn bị (anticipation)          | key `back` 4–8 khung trước hành động lớn                         | Vật/người bật đi từ đứng yên                    |
| Trễ và chồng (overlap)           | `lag(t, track, 0.05–0.12)` cho đầu, tay, vạt áo, tóc             | Mọi bộ phận dừng cùng một khung                 |
| Vượt đà và lắng (follow-through) | `settle(t, at, biên độ)` sau điểm dừng                           | Dừng "cụp" như phanh gấp                        |
| Giữ khung va chạm                | `impactHold` 2–4 khung ở tư thế tiếp xúc                         | Cú đánh trôi qua, mắt không kịp thấy            |
| Đường cong (arcs)                | tay/đầu đi theo cung: kết hợp x tuyến tính với y `ease` khác pha | Tay đi đường thẳng như robot                    |
| Giữ dáng sống (moving hold)      | `movingHold` + `breath(t, seed)` khác seed mỗi người             | Nhân vật đứng như sticker trong khi lời kể chạy |
| Trọng lượng                      | người nặng: chuẩn bị dài hơn, lắng chậm; người nhẹ: ngược lại    | Hắc Hùng và Hồ Thơm cùng nhịp                   |
| Không đối xứng                   | hai tay khác thời điểm, khác biên độ                             | Tư thế "gương" hai bên                          |

## 3. Đối thoại và phản ứng

- Nhân vật đang nói phải **mấp máy miệng** trong đúng cửa sổ câu của họ:
  `acting.mouth = talk(t, speechWindows(scene.captions, [các câu của họ]), seed)`.
  Miệng mở hơi trước tiếng (0,04 s), nhịp khoảng 7 âm tiết/giây, hai người
  không bao giờ đóng mở cùng nhịp. Người bị che (silhouette, quay lưng) thì
  để `mouth: 0`. Khẩu hình là đóng–mở theo câu, không phải âm vị; với cận mặt
  lâu, cân nhắc cắt sang người nghe để không lộ giới hạn này.
- Người nghe cũng diễn: một cái liếc, nghiêng đầu, chớp mắt **sau** câu quan
  trọng 0,2–0,4 s. Cắt sang phản ứng thay vì giữ người nói suốt câu dài.
- Đổi `mood` ở một điểm có lý do (nghe tin, bị chạm), kèm chuyển động nhỏ của
  đầu; không đổi mood giữa câu mà không có hành động.

## 4. Đi, chạy, va chạm

- Bàn chân trụ đứng yên trên mặt đất trong pha trụ; tốc độ di chuyển của thân
  phải khớp nhịp bước (`stride` của `InkFigure`), nếu không chân sẽ "trượt".
- Va chạm và đánh nhau: kể bằng **trước → khoảnh khắc ngoài khung hoặc trong
  bóng → hậu quả** (bụi, dây chão rung, người ngồi bệt, đám đông phản ứng).
  Giữ đúng hướng 180° giữa hai đối thủ; mỗi đòn một ý, đừng xoay nguyên khối
  nhân vật để giả cú ngã.
- Ngã/bị đẩy: thân đi trước, đầu và tay trễ theo (`lag`), chạm đất có
  `impactHold` và bụi, rồi `settle`.

## 5. Máy quay

- Đẩy máy (push-in) chậm ở câu quyết định: `keys` với `inOut`, 3–6% zoom, kết
  thúc trước câu tiếp theo; không zoom liên tục suốt cảnh.
- Lia theo nhân vật: máy trễ 0,1–0,2 s sau người và dừng mềm.
- Parallax khi máy di chuyển: nền ×0,1–0,2, giữa ×0,4, tiền cảnh ×1.

## 6. Kiểm tra

- Render một chuỗi 6–8 khung trải qua mỗi hành động chính
  (`render-keyframes --frames a,b,c…`) và xem như flipbook: phải thấy chuẩn
  bị, đỉnh, lắng, và các bộ phận không cùng dừng một lúc.
- Kiểm trong Studio ở tốc độ thật: chuyển động phụ có còn đều như máy không.
- Ghi vào README mỗi hành động chính: tư thế chính, thời điểm, ease đã chọn.
