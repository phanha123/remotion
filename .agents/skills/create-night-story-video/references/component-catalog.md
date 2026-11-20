# Danh mục component cho truyện minh họa

Đây là các đầu mối có thật, không phải danh sách cho phép import. Mở file
và call site để xác minh, nhất là sau khi đổi nhánh. Tìm ngoài danh mục nếu
khả năng cần vẫn còn thiếu.

| Khả năng                          | File và symbol                                                                                                                           | Hợp đồng và ràng buộc                                                                                                                                                                                                                                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tay/chân SVG, tiếp xúc đạo cụ     | [`Alex/Limb.tsx`](../../../../packages/example/src/Alex/Limb.tsx) · `Limb`, `Point`                                                      | Export, nhận `root`, `end`, `length`, `bend`, `color`, `width` trong SVG cha. Cảnh điều khiển điểm chạm và thời gian. Dùng trong [`NhanQua/Character.tsx`](../../../../packages/example/src/NhanQua/Character.tsx) và [`Alex/motion-entry.tsx`](../../../../packages/example/src/Alex/motion-entry.tsx).    |
| Mây, trời tối/hoàng hôn, cây động | [`Alex/Nature.tsx`](../../../../packages/example/src/Alex/Nature.tsx) · `Sky`, `Tree`                                                    | `Sky` nhận `night`/`sunset`, nền 1920×1080; `Tree` nhận `x`, `y`, `scale`, `phase`. Kiểm tra palette, viewBox và tốc độ theo frame. Call site: [`NhanQua/Film.tsx`](../../../../packages/example/src/NhanQua/Film.tsx).                                                                                     |
| Hiện dần, đếm vật trên lá         | [`DuMotDotXuong/Opening.tsx`](../../../../packages/example/src/DuMotDotXuong/Opening.tsx) · `Opening`, `Bone`, `BoneLineup`, `BoneCount` | `Opening` có export, nhận `label`, thiết kế 1024×576 với mốc cố định và số 28→29. Ba phần còn lại là private. Nếu cần cảnh đếm mới, cân nhắc tách phần hình/hành vi dùng chung thay vì sao chép cả đoạn mở. Call site: [`DuMotDotXuong/Film.tsx`](../../../../packages/example/src/DuMotDotXuong/Film.tsx). |
| Phụ đề sans-serif, nền đen        | [`DuMotDotXuong/Film.tsx`](../../../../packages/example/src/DuMotDotXuong/Film.tsx) · `CaptionLayer`                                     | Private, có nhánh ảnh cue mẫu và nhánh text. Nếu hợp, chỉ tách nhánh chữ; không lấy PNG hay manifest mẫu cho tập mới. [`MovingPillCaptions`](../../../../packages/example/src/moving-pill-captions.element.tsx) có export; kiểm tra hình pill và nhấn chữ trước khi chọn.                                   |
| Texture giấy                      | [`paper-texture.element.tsx`](../../../../packages/example/src/paper-texture.element.tsx) · `PaperTexture`                               | Có export, dựa trên effect `paper`. Mặc định là tấm trắng full canvas, không phải vignette tối; kiểm tra blend và chi phí render.                                                                                                                                                                           |

## Đọc kết quả dò

- `export` / `default`: thấy cú pháp export ở cấp module, không khẳng định
  đây là React component hay an toàn để import. `local`: không import trực
  tiếp. `re-export`: lần tới khai báo gốc. `registerRoot?`: kiểm tra entry,
  không import module đăng ký composition.
- Trình dò đọc JS/TS/JSX/TSX trong thư mục chỉ định, khớp từ khóa với tên,
  đường dẫn hoặc nguồn re-export, không phân biệt chữ hoa/thường. Bỏ qua
  build, tests, folder ẩn và symlink khi duyệt. Không chạy code tìm thấy.
  Component lồng trong hàm, dynamic exports và tên không phải PascalCase
  có thể không xuất hiện; tìm tiếp bằng grep/glob.

## Cập nhật sau khi dựng

Thêm một mục cho mỗi component mới đã được import và kiểm tra. Ghi file +
export, props thực sự cần, đơn vị tọa độ/frame, asset và ít nhất một cảnh dùng.
Nếu đổi export hoặc vị trí, sửa mục cũ, không để hai đường dẫn cho một
implementation. Timeline và asset trích riêng của phim không phải primitive.
