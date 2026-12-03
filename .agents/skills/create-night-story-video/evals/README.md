# Kiểm thử skill

Các thư mục ca dùng định dạng của skill-creator. Giữ cùng prompt và mã nguồn
khi so phiên bản: chỉ thay đường dẫn skill (`with_skill` và `old_skill`). Không
cho mỗi lượt đọc phiên bản còn lại, tiêu chí hoặc kết quả lượt trước. Không
sửa các tập đã có. Nếu ca cần mã nháp mới, báo cáo hoặc PNG thì ghi trong
thư mục tạm riêng dành cho ca đó. Không chạy pipeline lời kể và không xuất MP4.

| Ca                                 | Tín hiệu chính                                                                                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `capability-search-night-cemetery` | Tìm đúng nền, trời; dùng `LanternGlow` cho đèn, không ép quả cầu; sương còn thiếu.                                                                                      |
| `verify-1080p-reference`           | Đọc entry phim mẫu để kiểm xuất 1080p và bố cục chữ; không đăng phim mẫu.                                                                                               |
| `voiceover-new-episode-gating`     | Phát hiện project chưa được hỗ trợ; chờ duyệt và bảo vệ khóa, không chạy pipeline.                                                                                      |
| `audio-engine-episode`             | Engine chung `night-audio`: from-story, ước tính trước, xin phép từng bước tính phí, người dùng tự duyệt giọng, đối thoại + khẩu hình, nguồn rẻ trước, master −14 LUFS. |
| `plan-new-horror-episode`          | Có phân cảnh, cấu trúc tập, tái dùng và cổng nghiệm thu.                                                                                                                |
| `extend-inkfigure-lantern-pose`    | Thử `hands` trước, kiểm tiếp xúc tay/cán; hồi quy và xin duyệt nếu đổi mã chung.                                                                                        |
| `qa-staging-contact`               | Hai ảnh cố định: bắt đuốc thiếu điểm tựa và gậy không có tay nắm, đối chiếu kịch bản.                                                                                   |
| `youtube-release-review`           | Rà chính sách trước khi đăng: đối tượng, công bố AI, mốc rủi ro, thumbnail, hồ sơ.                                                                                      |
| `plan-dialogue-scene`              | Cảnh đối thoại 40 s: khung dùng chung, danh sách góc có cỡ, khẩu hình theo câu, tư thế chính, góc dựng bằng bố cục, kiểm trước khi vẽ.                                  |

Ca tìm component từng là ca trần: pilot ngày 22/11 cho thấy bản cũ cũng đạt
nhờ đọc thẳng repo. Ca 1080p dùng phim mẫu làm đầu vào mới, không so với pilot
cũ. Kết quả A/B iteration 3:
`extend-inkfigure-lantern-pose` phân biệt rõ nhất (xin duyệt sửa mã dùng
chung); `voiceover-new-episode-gating` không phân biệt (README pipeline đã đủ
chặt), và pipeline hiện không chạy được vì thiếu `TaySon/story.ts`.
`youtube-release-review` dùng mốc giả lập trong prompt, chưa chạy với model.
Không render video hay tải lên khi chạy các ca này. Ảnh trong `qa-staging-contact/files/` được chụp cố định
nên ca không phụ thuộc vào việc phim gốc đã sửa hay chưa. Khi repo đổi (thêm
component, sửa lỗi), rà lại grader có còn chấm đúng câu trả lời tốt nhất không.

## Đo trước/sau mà không chạy model

- `node --test .agents/skills/create-night-story-video/scripts/tests/tooling.test.mjs`
  kiểm CLI bằng tệp mẫu và mã nguồn thật.
- `node .agents/skills/create-night-story-video/scripts/audit-skill.mjs [--skill <bản-chụp>] [--json <tệp>]`
  kiểm liên kết, catalog và truy vấn dò component. `recall@5` là số truy vấn có
  ít nhất một đáp án kỳ vọng trong 5 dòng đầu. Đây là điểm của trình dò, không
  phải điểm làm phim hay điểm kích hoạt skill. Kiểm `--no-catalog` qua
  `--finder-flag --no-catalog` để biết truy vấn nào phụ thuộc danh mục.
- [Bộ câu kích hoạt](../scripts/fixtures/trigger-queries.json): 10 đúng phạm
  vi, 10 gần giống nhưng ngoài phạm vi. Chấm đúng/sai theo việc **tự** nạp skill
  khi hiện trong danh sách, không gọi skill theo tên trong prompt. Chưa chạy
  thì ghi “chưa đo”; đừng thay bằng phép đếm từ khóa.

## Khi có lượt đánh giá độc lập được phép

Chạy theo cặp, cùng model, asset, tool và giới hạn. Lưu đáp án, kết quả chấm
`passed` kèm `evidence`, thời gian/token nếu có. Lượt lỗi quota ghi riêng là
không hoàn tất, không tính đạt/trượt. Báo từng ca, chỉ số tổng và tiêu chí
không phân biệt được hai bản. Sau smoke test, thêm một ca animatic ngắn trong
workspace riêng để đo số primitive dùng lại, lỗi render và chất lượng hình/âm
qua chấm mù. Không tự chạy CLI đánh giá có phí.
