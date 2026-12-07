# Cấu hình Supabase cho Slow Dating

1. Sao chép `.env.example` thành `.env.local`. Điền URL dự án, publishable key, secret key phía máy chủ và địa chỉ gốc của ứng dụng. Ứng dụng cũng chấp nhận biến `NEXT_PUBLIC_SUPABASE_ANON_KEY` và `SUPABASE_SERVICE_ROLE_KEY` cho khóa cũ. Máy chủ dùng secret key để tạo token email và xử lý ảnh đại diện.
2. Chạy [0001_accounts.sql](migrations/0001_accounts.sql), sau đó [0002_auth_mail_limits.sql](migrations/0002_auth_mail_limits.sql) qua Supabase SQL Editor hoặc migration CLI. Hai migration tạo hồ sơ, khóa giới tính, áp dụng quyền truy cập theo tài khoản, tạo bucket ảnh đại diện và giới hạn tần suất gửi thư xác thực.
3. Trong Supabase Authentication, bật provider Email và **Confirm email**. Đặt **Site URL** bằng địa chỉ trong `NEXT_PUBLIC_SITE_URL`, rồi thêm địa chỉ đầy đủ `<SITE_URL>/auth/verify` vào **Redirect URLs**. Khi chạy local, dùng cùng một hostname, chẳng hạn `http://localhost:3000`, cho cả cấu hình và trình duyệt.

## Gửi email qua SMTP trong `.env.local`

Mẫu env đã điền sẵn `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587` và `SMTP_USER=contact.tjzenn@gmail.com`. Điền **Google App Password** vào `SMTP_PASS` sau khi bật xác minh hai bước. Trên bản triển khai, đặt các biến SMTP trong môi trường phía máy chủ. [Thông số SMTP của Gmail](https://support.google.com/mail/answer/7104828)

Máy chủ Slow Dating lấy token từ Supabase Auth và gửi thư trực tiếp qua SMTP bằng Nodemailer. Luồng này dùng cho xác nhận đăng ký, gửi lại thư xác nhận và đặt lại mật khẩu. [API tạo liên kết xác thực của Supabase](https://supabase.com/docs/reference/javascript/auth-admin-generatelink)

Sau khi cấu hình, kiểm tra đăng ký, xác nhận qua email, đăng nhập, đặt lại mật khẩu và tải một ảnh PNG hoặc JPG. Ảnh đầu ra có kích thước 512 × 512 và được lưu thành WebP. Tâm sự tự viết, lượt thích, bình luận và lời mời mẫu được lưu riêng theo tài khoản. Vịnh vẫn dùng bộ thư mẫu để câu.

## Lỗi `PGRST202` khi gửi thư

Mở SQL Editor của dự án trong `NEXT_PUBLIC_SUPABASE_URL` và chạy [0002_auth_mail_limits.sql](migrations/0002_auth_mail_limits.sql). Có thể chạy lại file này nếu đã chạy trước đó. Cuối file có lệnh yêu cầu PostgREST nạp lại bộ nhớ đệm schema. [Hướng dẫn làm mới schema cache](https://supabase.com/kb/troubleshooting/refresh-postgrest-schema)
