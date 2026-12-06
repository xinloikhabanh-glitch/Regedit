# Đưa lên GitHub để tự động build .exe

Lần này workflow **không** dùng `working-directory` (khác với dự án Plist Editor trước), vì vậy
`package.json` phải nằm **ngay tại gốc repo** — tức là bạn đẩy đúng **nội dung bên trong** thư mục
`mk-optimizer`, không phải đẩy cả thư mục `mk-optimizer` như 1 thư mục con.

## Bằng Git (khuyên dùng — giữ đúng cấu trúc, không lo lỗi "hidden file")

```bash
cd mk-optimizer      # vao DUNG thu muc nay, noi co san package.json
git init
git add .
git commit -m "Mouse Keyboard Optimizer"
git branch -M main
git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo-moi>.git
git push -u origin main
```

(Tạo repo trống mới trên GitHub trước, tên tuỳ bạn, ví dụ `mouse-keyboard-optimizer`.)

## Bằng web (kéo-thả)

1. Tạo repo trống mới trên GitHub.
2. Add file → Upload files.
3. Mở thư mục `mk-optimizer` đã giải nén ra, kéo **toàn bộ các mục bên trong nó** (package.json,
   main.js, preload.js, lib/, app/, build/, reg/, .github/, README.md) thả vào khung upload — kéo từng
   mục trong `mk-optimizer`, đừng kéo cả thư mục `mk-optimizer` bao ngoài.
4. Commit changes.

## Xem kết quả

Tab **Actions** → sau khi push, workflow "Build Windows .exe" tự chạy → đợi vài phút → vào lần chạy
đó → mục **Artifacts** → tải file `.exe` về.
