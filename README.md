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
→ ra file `dist/MouseKeyboardOptimizer-Setup-1.6.0.exe` (có wizard: chọn thư mục cài, tạo shortcut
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

### Mới trong v1.6 — Game tự động & kiểm tra phần cứng

**Tab 🎯 Game tự động**
- **Tự đổi cấu hình theo game**: thêm game (chọn từ ứng dụng đang chạy hoặc file `.exe`) và gán profile cho từng game.
  Mở game → app tự áp dụng profile (vd. FPS: tắt gia tốc, phím nhạy nhất). Đóng game → **tự trả về đúng cài đặt
  trước khi chơi**. Chạy nền ở khay hệ thống, kiểm tra mỗi 4 giây. Nhiều game cùng lúc, tắt tính năng hoặc thoát
  app khi đang chơi đều được trả lại đúng cài đặt gốc. Cấu hình "chính" của bạn (dùng khi bật máy) không bị đổi.
- **Ưu tiên CPU cho game**: đặt mức Cao / Cao hơn bình thường mỗi lần game mở (không cần Admin). Nên để "Không đổi"
  với game có anti-cheat mạnh (Vanguard, FACEIT…).
- **Tắt Fullscreen Optimizations cho từng game** (ghi vào `HKCU`, riêng cho file `.exe` đó, tắt đi là trả lại như cũ).
- Khi bật "Tự động áp dụng khi khởi động Windows" và có game trong danh sách, app khởi động ẩn vào khay thay vì thoát.

**Tab 🧪 Kiểm tra**
- **Phát hiện chuột click đúp lỗi (chatter)**: đếm cặp click cách nhau dưới 40 ms cho từng nút trái/giữa/phải.
- **Kiểm tra bàn phím**: số phím giữ cùng lúc tối đa và phát hiện phím "dội" (nhả rồi nhận lại dưới 25 ms).

Ngoài ra bỏ các `style=""` nội tuyến bị CSP của app chặn; script `dist` dùng `--publish never`.

### Mới trong v1.4 — tinh chỉnh sâu hơn (tầng driver/hệ thống, cần quyền Admin)

Tab mới **"⚙️ Nâng cao"** — khác với các cài đặt trước (chỉ ghi `HKCU`, không cần quyền gì), 2 mục này
ghi vào `HKLM` nên mỗi lần bấm Áp dụng sẽ hiện hộp thoại UAC xin quyền Admin của Windows:

- **Bộ đệm input chuột/bàn phím (driver)** — chỉnh `MouseDataQueueSize` / `KeyboardDataQueueSize`
  (mặc định Windows là 100). Giảm xuống ~20-50 là tinh chỉnh được cộng đồng FPS dùng chuột polling
  rate cao (500-1000Hz) áp dụng để giảm input lag; hiệu quả thực tế vẫn còn tranh cãi nên app chỉ cho
  chỉnh bằng thanh trượt (khoá trong khoảng 8-100, không cho đặt quá thấp gây mất tín hiệu chuột) kèm
  cảnh báo rõ ràng. **Cần khởi động lại máy** mới có hiệu lực vì driver chỉ đọc giá trị này lúc boot.
- **Tắt Nagle's Algorithm cho mạng** — đặt `TcpAckFrequency=1` và `TCPNoDelay=1` trên mọi card mạng,
  giảm độ trễ cho các gói tin nhỏ/gửi liên tục (game online), không ảnh hưởng tốc độ tải file lớn. Có
  thể bật/tắt lại bất cứ lúc nào, không cần khởi động lại (khuyến nghị tắt/bật lại card mạng để chắc ăn).

Cả 2 đều implement qua cơ chế tự mở 1 tiến trình PowerShell quyền Admin riêng (giống Task Scheduler
"Run as administrator"), không nâng quyền toàn bộ app — phần còn lại của app vẫn chạy quyền user bình
thường như trước.

### Mới trong v1.3

- **Khay hệ thống (system tray)**: bấm nút X không thoát app nữa — app thu nhỏ xuống khay hệ thống để
  chạy nền. Chuột phải vào icon khay để: mở lại cửa sổ, áp dụng lại cấu hình gần nhất, bật/tắt tự
  khởi động cùng Windows, hoặc Thoát hẳn.
- **Phím tắt toàn cục `Ctrl + Alt + M`**: bật/tắt nhanh gia tốc chuột (1:1) ngay cả khi đang chơi
  game toàn màn hình, không cần Alt-Tab mở lại app. Có thông báo nhỏ (balloon) xác nhận đã đổi.
- **Sao lưu / khôi phục toàn bộ dữ liệu app** (tab Tổng quan): xuất tất cả profile, lịch sử hoàn tác
  và cấu hình áp dụng gần nhất ra 1 file `.json`, dùng để khôi phục khi cài lại Windows hoặc chuyển
  sang máy mới.

### Mới trong v1.2

- **Tự động áp dụng lại khi khởi động Windows** (tab Tổng quan): bật checkbox để app tự chạy ẩn lúc
  đăng nhập Windows và áp lại đúng cấu hình bạn vừa áp dụng gần nhất — phòng khi Windows Update hoặc
  1 chương trình khác ghi đè mất cài đặt.
- **Xuất báo cáo chẩn đoán (.txt)** (tab Tổng quan): gộp thông tin máy, cài đặt hiện tại, chế độ
  nguồn và danh sách khởi động vào 1 file để lưu lại hoặc gửi người khác xem giúp.
- Đã thêm lại `"publish": null` vào `package.json` (lỗi "GitHub Personal Access Token is not set"
  khi build bằng GitHub Actions).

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
