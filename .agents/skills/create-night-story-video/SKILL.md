---
name: create-night-story-video
description: Create editable Remotion videos in the Vietnamese illustrated horror style of “Dư một đốt xương”. Use for “truyện ma đêm khuya 2D”, “làm video theo mẫu Dư một đốt xương”, or new episodes in this style. Inspect and reuse project components first; only build missing capabilities and register reusable additions for later films.
---

# Dựng truyện ma đêm khuya theo mẫu

Skill nội bộ cho phim mới theo **phong cách** của _Dư một đốt xương_, không
phải quy trình cắt lại MP4 nguồn. Mặc định dùng nội dung mới, không bê nguyên
lời kể, phụ đề, nhãn kênh hoặc các lớp hình từ mẫu. Chỉ tái dùng tư liệu của
mẫu khi người dùng yêu cầu rõ phần cần giữ và có quyền sử dụng.

## 1. Chốt brief và phân cảnh

- Đọc [hồ sơ phong cách](references/reference-style.md). Nếu có mẫu mới, xem
  chuỗi khung đầu, giữa và cuối; đo tỷ lệ, fps, vị trí chữ và nhịp cắt. Nếu
  không đọc được tệp mẫu, dùng hồ sơ và nói rõ giới hạn đối chiếu.
- Giữ yêu cầu mới nhất về nội dung, thời lượng, chữ, ngôn ngữ và âm thanh.
  Mặc định minh họa 2D, 16:9, 1024×576, 24 fps như mẫu; không lấy 13:16 làm
  thời lượng mặc định. Lấy nhịp lời kể để quyết định độ dài cảnh và điểm cắt.
- Lập bảng ngắn: **mốc theo lời kể → hành động hoặc manh mối → kiểu khung →
  chuyển động/chữ → component cần**. Phân biệt chi tiết phải thay đổi với
  phần nên giữ tĩnh để tạo căng thẳng.

## 2. Tìm component trước khi viết code

1. Đọc `AGENTS.md`, xem `git status` và giữ nguyên công việc đang có. Tìm theo
   thứ tự: thư mục phim và các import hiện tại → thư viện dùng chung của
   package → phim khác trong dự án → primitive/package Remotion đã có trong
   dependencies. Tra [danh mục](references/component-catalog.md) làm đầu
   mối, nhưng luôn kiểm tra lại mã nguồn hiện tại.
2. Dùng trình dò chỉ đọc hoặc `glob`/`grep`. Tìm theo cả chức năng và tên đạo
   cụ (`glow`, `Lantern`, `vignette`, không chỉ `Cemetery`). Từ gốc repo:

   ```sh
   node .agents/skills/create-night-story-video/scripts/find-components.mjs packages/example/src/DuMotDotXuong Bone Opening Caption
   node .agents/skills/create-night-story-video/scripts/find-components.mjs packages/example/src Lamp Lantern Glow Vignette
   ```

   Công cụ gợi ý `file:dòng` và kiểu export, không tự quyết tương thích.
   Nếu không có kết quả hoặc thiếu TypeScript cục bộ, dùng `glob`/`grep` với
   từ đồng nghĩa, đọc JSX nơi sử dụng và lần qua re-export. Không cài thêm
   dependency chỉ để dò.

3. Mở implementation và một call site nếu có. Kiểm tra export, props,
   kích thước/viewBox, fps và frame local của `Sequence`, palette/nét viền,
   hành động, layout, tài nguyên/quyền sử dụng và dependency. Không import
   entry có `registerRoot()` hoặc module có side effect lúc import.
4. Ghi một dòng cho mỗi khả năng: **nhu cầu | file + symbol đã đọc (hoặc
   phạm vi + từ khóa đã tìm) | quyết định | lý do**. Chọn theo thứ tự:
   - **Dùng lại:** import và truyền props hoặc phối hợp primitive sẵn có.
     Không sao chép implementation chỉ để đổi màu hay timing.
   - **Mở rộng:** thêm biến thể nhỏ, giữ mặc định và hành vi cho call site cũ.
     Nếu phần phù hợp đang private, chỉ tách phần cần dùng ra module thuần,
     cho phim cũ import lại và kiểm tra phim cũ không đổi.
   - **Tạo mới:** chỉ cho phần còn thiếu sau khi đã tìm các phạm vi trên và
     ghi rõ vì sao ứng viên không thể dùng/mở rộng an toàn. Không ép dùng
     component đúng tên nhưng sai chức năng hoặc phong cách.

## 3. Để component mới dùng được ở tập sau

- Dùng thư mục `components`/`lib` chia sẻ của package. Với `packages/example`,
  nếu chưa có chỗ phù hợp, đặt primitive mới thực sự cần dùng tại
  `src/lib/illustrated-story/<TênComponent>.tsx`. Không tạo thư viện trống
  hoặc dời hàng loạt component cũ để dự phòng.
- Đặt tên theo khả năng (ví dụ `LanternGlow`), không theo tên tập/nhân vật.
  Export component và kiểu props cần cho nơi import. Tách khỏi `registerRoot`,
  lời kể, thứ tự cảnh và timing cụ thể của tập. Dùng props cho nội dung, pose,
  điểm neo, palette hoặc cue khi cần đổi. Không cứng hóa đường dẫn cá nhân
  hoặc tư liệu trong `out/`. Props nội bộ mới dùng required nullable khi cần
  giá trị rỗng.
- Dùng viewBox/đơn vị rõ ràng và frame local hoặc tiến độ truyền vào. Quy
  đổi theo fps nếu mốc dùng giây. Giữ animation giống nhau khi tua và render;
  dùng ID SVG riêng theo instance, không dựa vào đồng hồ thực hay random
  không có seed.
- Kiểm tra import vào cảnh khác và hai instance với props khác nhau, không
  rò timing, trạng thái hoặc ID. Nếu chưa có tập thứ hai, dùng preview tạm.
- Thêm đường dẫn, export, props, tọa độ/frame, tài nguyên và một call site
  đang chạy vào [danh mục](references/component-catalog.md). Không đăng ký
  component chưa tồn tại hoặc chưa được thử.

## 4. Dựng, kiểm tra, giao

- Áp dụng [remotion-new-markup](../remotion-new-markup/SKILL.md). Giữ cảnh,
  chuyển động, phụ đề và tiếng chỉnh được; dùng JSX riêng cho cảnh chỉnh độc
  lập. Không bake phụ đề tập mới vào ảnh hay dùng MP4 mẫu làm toàn bộ nền.
  Ưu tiên lời kể được cung cấp hoặc đã duyệt. Với lời kể mới, theo [quy trình
  voiceover](../../../packages/example/scripts/voiceover/README.md): dry-run,
  duyệt mẫu, xin phép trước khi gọi API tính phí; không để khóa trong bundle.
- Typecheck và format phần thay đổi. Xem chuỗi khung ở một điểm lộ manh mối,
  cảnh chuyển sáng–tối và đoạn kết. Rà chữ tiếng Việt, đồng bộ lời kể/phụ đề
  và nhịp cắt. Nếu đổi component dùng chung, kiểm tra cảnh cũ chịu ảnh hưởng.
- Mở đúng entry/composition theo [quy trình Studio](../studio/SKILL.md), dùng
  URL CLI in ra. Xác minh phát và tua được cả phim kèm tiếng nếu có. Giao link
  xem và tóm tắt component đã dùng lại/mở rộng/tạo mới. Chỉ xuất MP4 khi được
  yêu cầu.
