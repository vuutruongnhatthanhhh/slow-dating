# Cấu hình Supabase cho Slow Dating

1. Sao chép `.env.example` thành `.env.local`. Điền URL dự án, publishable key, secret key phía máy chủ và địa chỉ gốc của ứng dụng. Ứng dụng cũng chấp nhận biến `NEXT_PUBLIC_SUPABASE_ANON_KEY` và `SUPABASE_SERVICE_ROLE_KEY` cho khóa cũ. Máy chủ dùng secret key để tạo token email và xử lý ảnh đại diện.
2. Chạy lần lượt [0001_accounts.sql](migrations/0001_accounts.sql), [0002_auth_mail_limits.sql](migrations/0002_auth_mail_limits.sql), [0003_real_letters.sql](migrations/0003_real_letters.sql), [0004_remove_sample_activity.sql](migrations/0004_remove_sample_activity.sql), [0005_caught_letters.sql](migrations/0005_caught_letters.sql), [0006_matches.sql](migrations/0006_matches.sql), [0007_unmatch.sql](migrations/0007_unmatch.sql), [0008_letter_images.sql](migrations/0008_letter_images.sql), [0009_delete_posts.sql](migrations/0009_delete_posts.sql), [0010_partner_profile.sql](migrations/0010_partner_profile.sql), [0011_partner_feedback.sql](migrations/0011_partner_feedback.sql), [0012_letter_voices.sql](migrations/0012_letter_voices.sql), [0013_message_images.sql](migrations/0013_message_images.sql), [0014_message_edits.sql](migrations/0014_message_edits.sql), [0015_photo_messages_recall_only.sql](migrations/0015_photo_messages_recall_only.sql), [0016_edit_once.sql](migrations/0016_edit_once.sql) và [0017_voice_only_letters.sql](migrations/0017_voice_only_letters.sql) qua Supabase SQL Editor hoặc migration CLI. Với dự án đã có Supabase, tiếp tục từ file đầu tiên chưa chạy.
3. Trong Supabase Authentication, bật provider Email và **Confirm email**. Đặt **Site URL** bằng địa chỉ trong `NEXT_PUBLIC_SITE_URL`, rồi thêm địa chỉ đầy đủ `<SITE_URL>/auth/verify` vào **Redirect URLs**. Khi chạy local, dùng cùng một hostname, chẳng hạn `http://localhost:3000`, cho cả cấu hình và trình duyệt.

## Gửi email qua SMTP trong `.env.local`

Mẫu env đã điền sẵn `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587` và `SMTP_USER=contact.tjzenn@gmail.com`. Điền **Google App Password** vào `SMTP_PASS` sau khi bật xác minh hai bước. Trên bản triển khai, đặt các biến SMTP trong môi trường phía máy chủ. [Thông số SMTP của Gmail](https://support.google.com/mail/answer/7104828)

Máy chủ Slow Dating lấy token từ Supabase Auth và gửi thư trực tiếp qua SMTP bằng Nodemailer. Luồng này dùng cho xác nhận đăng ký, gửi lại thư xác nhận và đặt lại mật khẩu. [API tạo liên kết xác thực của Supabase](https://supabase.com/docs/reference/javascript/auth-admin-generatelink)

Sau khi cấu hình, kiểm tra đăng ký, xác nhận qua email, đăng nhập, đặt lại mật khẩu và tải một ảnh PNG hoặc JPG. Ảnh đầu ra có kích thước 512 × 512 và được lưu thành WebP.

## Tâm sự trong vịnh

Vịnh dùng thư thật trên Supabase. Khi gửi tâm sự mới, người dùng đồng thời chia sẻ thư ẩn danh vào vịnh. Thư đã lưu trước khi chạy 0003 vẫn riêng tư. Tác giả có thể mở **Trang cá nhân → Đã viết** rồi chọn **Thả vào vịnh** cho từng thư muốn chia sẻ.

Migration 0004 xóa lượt thích, bình luận và lời mời kết nối gắn với mã thư mẫu từ bản cũ. Tất cả tâm sự do người dùng tự viết và tương tác trên các tâm sự đó được giữ lại.

Từ migration 0005, mỗi tài khoản chỉ câu được một lá thư một lần. Thư đã câu nằm trong **Trang cá nhân → Đã câu**. Chạy migration này trước khi triển khai bản ứng dụng mới.

Từ migration 0006, hai người match khi mỗi người đã nhấn **Kết nối** ở một thư của người kia. Khi match, hai người thấy tên và ảnh đại diện của nhau và nhắn tin trên **Đảo hoang**. Những cặp đã kết nối với nhau trước migration được match ngay khi chạy file.

Migration 0007 cho phép một trong hai người hủy kết nối trên đảo hoang. Khi hủy, đảo và toàn bộ tin nhắn bị xóa, lời mời kết nối của cả hai được rút lại, và hai người quay về vịnh.

Migration 0008 cho phép đính kèm tối đa 5 ảnh vào mỗi tâm sự. Máy chủ chuyển ảnh sang WebP, cạnh dài tối đa 1600 px, rồi lưu vào bucket riêng tư `slow-dating-letter-images` bằng secret key. Chỉ tác giả và người đã câu được thư mới xem được ảnh.

Migration 0009 cho phép tác giả xóa tâm sự trong **Trang cá nhân → Đã viết**. Ảnh, lượt thích, bình luận, lời mời kết nối và lượt câu của thư bị xóa theo; các cặp đã match vẫn giữ nguyên.

Migration 0010 thêm trang hồ sơ của người đã match. Trên đảo hoang, bấm tên hoặc ảnh của người kia để xem các tâm sự họ đã thả vào vịnh, kèm ảnh. Thư riêng tư không hiện. Khi hủy kết nối, cả hai không mở được trang này nữa.

Migration 0011 hiện số lượt thích và bình luận dưới từng tâm sự trên trang hồ sơ đó. Người xem có thể thích và bình luận ngay trên trang. Người bình luận vẫn ẩn danh; bình luận của chính người xem được ghi là **Bạn**.

Migration 0012 cho phép thu giọng nói trực tiếp khi viết tâm sự, mỗi thư một bản ghi tối đa 1 phút. Bản ghi được lưu vào bucket riêng tư `slow-dating-letter-voices` bằng secret key. Ai xem được ảnh của thư thì nghe được giọng nói. Khi xóa thư, file ghi âm cũng bị xóa. Trình duyệt cần quyền dùng micro, và trang phải chạy trên HTTPS hoặc `localhost`.

Migration 0013 cho phép gửi ảnh khi nhắn tin trên đảo hoang, mỗi tin một ảnh, có thể kèm chữ. Máy chủ chuyển ảnh sang WebP và lưu vào bucket riêng tư `slow-dating-message-images`. Chỉ hai người trong cặp match xem được. Khi hủy kết nối, ảnh bị xóa cùng tin nhắn.

Migration 0014 cho phép người gửi chỉnh sửa và thu hồi tin nhắn trên đảo hoang. Mỗi lần sửa, bản cũ được lưu lại; cả hai người bấm **Đã chỉnh sửa** để xem lịch sử. Tin nhắn thu hồi vẫn giữ chỗ trong cuộc trò chuyện nhưng mất chữ, ảnh và lịch sử chỉnh sửa; file ảnh trên Storage bị xóa.

Migration 0015: tin nhắn có ảnh chỉ thu hồi được, không chỉnh sửa được.

Migration 0016: mỗi tin nhắn chữ chỉ được chỉnh sửa một lần.

Migration 0017: tâm sự có thể chỉ có giọng nói, không cần chữ. Máy chủ kiểm tra bản ghi rồi lưu thư bằng secret key; ai gửi thẳng qua API bằng khóa của mình vẫn phải có chữ.

Dùng hai tài khoản có lựa chọn quan tâm phù hợp để thử gửi và câu thư. Người gửi xem phản hồi dưới bài của mình trong mục **Đã viết**.

## Lỗi `PGRST202` khi gửi thư

Mở SQL Editor của dự án trong `NEXT_PUBLIC_SUPABASE_URL` và chạy [0002_auth_mail_limits.sql](migrations/0002_auth_mail_limits.sql). Có thể chạy lại file này nếu đã chạy trước đó. Cuối file có lệnh yêu cầu PostgREST nạp lại bộ nhớ đệm schema. [Hướng dẫn làm mới schema cache](https://supabase.com/kb/troubleshooting/refresh-postgrest-schema)
