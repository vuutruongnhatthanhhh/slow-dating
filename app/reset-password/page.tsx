import Link from "next/link";
import { hasRecovery } from "../../lib/recovery";
import { serverSupabase } from "../../lib/supabase/server";
import { AuthForm } from "../auth/form";
import AuthShell from "../auth/shell";

export const metadata = { title: "Đặt lại mật khẩu — Slow Dating" };

export default async function ResetPassword() {
  const supabase = await serverSupabase();
  const ready = supabase && await hasRecovery(supabase);
  return <AuthShell title="Đặt lại mật khẩu" description={ready ? "Chọn mật khẩu mới cho tài khoản của bạn." : "Bạn cần mở liên kết đặt lại mật khẩu trong email."}>
    {ready ? <AuthForm mode="reset" configured /> : <Link href="/forgot-password" className="account-text-link">Yêu cầu liên kết mới</Link>}
  </AuthShell>;
}
