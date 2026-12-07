import { supabaseConfig } from "../../lib/supabase/config";
import { AuthForm } from "../auth/form";
import AuthShell from "../auth/shell";

export default function ResendConfirmation() {
  return <AuthShell title="Gửi lại thư xác nhận" description="Nhập email đã dùng để đăng ký Slow Dating.">
    <AuthForm mode="resend" configured={Boolean(supabaseConfig())} />
  </AuthShell>;
}
