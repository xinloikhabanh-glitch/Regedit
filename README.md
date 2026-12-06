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
→ ra file `dist/MouseKeyboardOptimizer-Setup-1.1.0.exe` (có wizard: chọn thư mục cài, tạo shortcut
Desktop/Start Menu).

Chạy thử không cần build:
```bash
npm start
```

### App làm được gì (v1.1)

**Tổng quan** — CPU/RAM theo thời gian thực, "Điểm tối ưu cho game" (8 tiêu chí) và nút áp dụng bộ đề xuất 1 chạm.

**Chuột & Bàn phím**
- Tắt gia tốc chuột, tốc độ con trỏ (hiển thị hệ số x), độ trễ tooltip, double-click, cuộn con lăn.
- Độ trễ / tốc độ lặp phím, độ trễ menu.
- Tắt popup Sticky / Filter / Toggle Keys (hết cảnh Shift 5 lần nhảy cửa sổ giữa trận game).
- **Profile**: có sẵn FPS, Phản hồi nhanh (máy yếu), Văn phòng, Mặc định; lưu profile riêng, xuất/nhập file `.mko.json`.
- **Hoàn tác**: tự sao lưu cài đặt trước mỗi lần áp dụng (giữ 10 bản gần nhất).

**Game & Hệ thống** — bật Game Mode, tắt Game DVR (quay nền), tắt hiệu ứng trong suốt / hiệu ứng động cửa sổ, đổi Power plan (kèm thêm Ultimate Performance).

**Dọn dẹp** — quét rồi mới dọn: %TEMP%, shader cache DirectX / NVIDIA, CrashDumps. Chỉ xoá file cũ hơn 1 giờ, bỏ qua file đang bị khoá.

**Khởi động** — xem và bật/tắt app khởi động cùng Windows (giống Task Manager, không xoá gì).

**Kiểm tra** — đo polling rate chuột (ước lượng) và tốc độ click (CPS).

### Sửa lỗi so với v1.0
- `SPI_SETMOUSESPEED` truyền sai kiểu tham số (con trỏ mảng thay vì giá trị) nên tốc độ con trỏ có thể không áp dụng đúng ngay.
- Mã `SPI_SETMOUSEHOVERTIME` sai (0x6403 → 0x0067) nên độ trễ tooltip không áp dụng tức thì.
- PowerShell giờ chạy qua file `.ps1` tạm thay vì `-Command`, tránh lỗi quoting / giới hạn độ dài.

### Về mặt an toàn/kỹ thuật

- Mọi thay đổi chỉ nằm trong `HKEY_CURRENT_USER\Control Panel\Mouse`,
  `HKEY_CURRENT_USER\Control Panel\Keyboard`, `HKEY_CURRENT_USER\Control Panel\Desktop` — đúng những
  khoá mà bản thân hộp thoại "Mouse Properties" / "Keyboard Properties" có sẵn của Windows cũng ghi
  vào, không có gì nằm ngoài phạm vi cài đặt input chuẩn của hệ điều hành.
- Không yêu cầu quyền Administrator, không chèn mã vào bất kỳ ứng dụng/tiến trình nào khác.
- App chạy PowerShell nội bộ (ẩn cửa sổ) để thực hiện ghi registry + gọi API — không gửi dữ liệu gì
  ra ngoài mạng.
