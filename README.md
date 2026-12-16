# Quản trị quà tặng Hill Rush

Mở [trang quản trị](https://hoangvu2k7.github.io/admingame1/) để tạo mã, xem số lượt nhận và thu hồi mã. Người chơi nhập mã trong gara của [game trên Render](https://game1-sc1g.onrender.com/) hoặc [bản GitHub Pages](https://hoangvu2k7.github.io/game1/).

Để tặng **Formula Rossa**, vào **Tạo mã → Xe**, tìm `Formula Rossa` hoặc `400` rồi chọn xe đỏ trắng. Kiểm tra **Xe Formula Rossa** trong gói quà trước khi bấm **Tạo mã quà tặng**. Người nhận mở xe trực tiếp, không mất xu vàng hay ngọc.

Để tặng **Expedition 1000**, vào **Tạo mã → Xe**, tìm `Expedition` hoặc `1000` rồi chọn SUV xanh ô liu. Xe nhận kèm sơn ô liu và mâm beadlock nguyên bản, hỗ trợ chơi địa hình và phòng **Xe gara**. Bản gốc chạy 0–500 m trong 3 giây trên đường thẳng, đạt 1.000 km/h và có thể tăng tiếp tới 1.200 km/h khi lắp Nitro. Xe Expedition đã tặng trước đây tự dùng thông số mới, không cần tặng lại.

## Cấu hình

- GitHub Pages phát hành thư mục `/docs` của nhánh `main`. Repo này chỉ chứa giao diện và tài nguyên công khai.
- [Máy chủ game](https://github.com/hoangvu2k7/game1) xử lý đăng nhập và lưu mã. Đặt `GIFT_ADMIN_PASSWORD` trong **Environment** của dịch vụ Render. Không lưu mật khẩu, token hoặc dữ liệu quản trị vào Git.
- Render mặc định cho phép trang quản trị tại origin `https://hoangvu2k7.github.io`. Khi đổi tên miền, đặt `GIFT_ADMIN_ORIGIN` trên máy chủ bằng origin HTTPS mới, không gồm đường dẫn dự án. Nếu đổi máy chủ API, cập nhật địa chỉ trong `docs/admin.js`, `docs/index.html` và kiểm thử đường dẫn.
- Phiên đăng nhập chỉ được lưu trong bộ nhớ của tab. Tải lại trang, đóng tab, khởi động lại máy chủ hoặc hết 4 giờ đều cần đăng nhập lại.
- Render Free có thể cần hơn một phút để thức dậy. Để giữ mã và lịch sử sau khi triển khai lại, cấu hình `GIFT_TURSO_URL` và `GIFT_TURSO_TOKEN` trên Render trước khi phát mã.

## Phát triển

Đặt hai repo cạnh nhau trong các thư mục `xedua` và `admingame1`. Chạy `npm ci` rồi `npm start` trong `xedua` và mở [trang quản trị cục bộ](http://localhost:3000/admin). Dữ liệu thử nằm trong máy của bạn.

Khi danh mục hoặc hình ảnh game thay đổi, chạy các lệnh sau trong `admingame1` và kiểm tra thay đổi trước khi đẩy lên `main`.

```sh
node scripts/sync-game.mjs ../xedua
node --check docs/admin.js
node --test scripts/site.test.mjs
```
