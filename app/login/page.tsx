import { redirect } from "next/navigation";
import { authenticatedClient } from "../../lib/account";
import { hasRecovery } from "../../lib/recovery";
import { supabaseConfig } from "../../lib/supabase/config";
import { AuthForm } from "../auth/form";
import AuthShell from "../auth/shell";
import { lastLoginEmail } from "./email-cookie";

export const metadata = { title: "Đăng nhập — Slow Dating" };

export default async function Login({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const auth = await authenticatedClient();
  if (auth) redirect(await hasRecovery(auth.supabase) ? "/reset-password" : "/");
  const [{ reset }, email] = await Promise.all([searchParams, lastLoginEmail()]);
  return <AuthShell title="Đăng nhập" description="Vào Slow Dating để tiếp tục những câu chuyện của bạn.">
    <AuthForm mode="login" configured={Boolean(supabaseConfig())} initialEmail={email}
      notice={reset === "done" ? "Đã đổi mật khẩu. Bạn có thể đăng nhập bằng mật khẩu mới." : undefined} />
  </AuthShell>;
}
