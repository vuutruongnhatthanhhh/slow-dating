import { supabaseConfig } from "../../lib/supabase/config";
import { AuthForm } from "../auth/form";
import AuthShell from "../auth/shell";

export const metadata = { title: "Quên mật khẩu — Slow Dating" };

export default function ForgotPassword() {
  return <AuthShell title="Quên mật khẩu" description="Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu.">
    <AuthForm mode="forgot" configured={Boolean(supabaseConfig())} />
  </AuthShell>;
}
