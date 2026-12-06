# Mouse & Keyboard Optimizer

Công cụ tối ưu cài đặt chuột & bàn phím cho Windows. Có 2 cách dùng, độc lập với nhau:

## Cách 1 — Nhanh gọn: file `.reg` (trong thư mục `reg/`)

- `Toi-uu-chuot-ban-phim.reg` — double-click để áp dụng ngay bộ cài đặt tối ưu đề xuất (tắt gia tốc
  chuột, tăng tốc phản hồi bàn phím, giảm độ trễ tooltip/menu). Windows sẽ hỏi xác nhận "Bạn có chắc
  muốn thêm thông tin vào Registry?" → chọn **Yes**.
- `Khoi-phuc-mac-dinh.reg` — double-click để trả lại đúng cài đặt mặc định gốc của Windows nếu muốn
  hoàn tác.
- Cả 2 file chỉ sửa **HKEY_CURRENT_USER** (tài khoản Windows hiện tại), **không cần quyền
  Administrator**, không đụng tới tài khoản khác trên máy.
- Lưu ý: dùng file `.reg` thì 1 số cài đặt (đặc biệt là tắt gia tốc chuột) **cần đăng xuất rồi đăng
  nhập lại** (hoặc khởi động lại máy) mới có hiệu lực đầy đủ — khác với app GUI ở Cách 2 vốn áp
  dụng ngay lập tức.

## Cách 2 — App có giao diện, áp dụng ngay không cần đăng xuất, có thanh trượt tinh chỉnh

Thư mục gốc (`package.json`, `main.js`, `app/`...) là 1 ứng dụng Electron đóng gói thành `.exe` có
**wizard cài đặt** (giống app Plist Editor trước đó).

### Build ra file cài đặt .exe

```bash
npm install
npm run dist
```
→ ra file `dist/MouseKeyboardOptimizer-Setup-1.0.0.exe` (có wizard: chọn thư mục cài, tạo shortcut
Desktop/Start Menu).

Chạy thử không cần build:
```bash
npm start
```

### App làm được gì

- Đọc đúng cài đặt hiện tại của Windows khi mở app (không ghi đè mù quáng).
- 6 thanh trượt + 1 checkbox: tắt gia tốc chuột, tốc độ con trỏ, độ trễ tooltip, tốc độ double-click,
  độ trễ/tốc độ lặp phím, độ trễ mở menu.
- Bấm **"Áp dụng ngay"**: ghi vào Registry (HKEY_CURRENT_USER, không cần Admin) **và** gọi thẳng API
  `SystemParametersInfo` của Windows để áp dụng **tức thì**, không cần đăng xuất/khởi động lại.
- Bấm **"Khôi phục mặc định Windows"**: trả về đúng giá trị gốc của Windows.

### Về mặt an toàn/kỹ thuật

- Mọi thay đổi chỉ nằm trong `HKEY_CURRENT_USER\Control Panel\Mouse`,
  `HKEY_CURRENT_USER\Control Panel\Keyboard`, `HKEY_CURRENT_USER\Control Panel\Desktop` — đúng những
  khoá mà bản thân hộp thoại "Mouse Properties" / "Keyboard Properties" có sẵn của Windows cũng ghi
  vào, không có gì nằm ngoài phạm vi cài đặt input chuẩn của hệ điều hành.
- Không yêu cầu quyền Administrator, không chèn mã vào bất kỳ ứng dụng/tiến trình nào khác.
- App chạy PowerShell nội bộ (ẩn cửa sổ) để thực hiện ghi registry + gọi API — không gửi dữ liệu gì
  ra ngoài mạng.
