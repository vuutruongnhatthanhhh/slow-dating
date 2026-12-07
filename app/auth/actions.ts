"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requestAuthMail } from "../../lib/auth-mail";
import { hasRecovery, markRecovery, recoveryCookie } from "../../lib/recovery";
import { clearSupabaseCookies, serverSupabase } from "../../lib/supabase/server";

export type AuthMode = "login" | "register" | "forgot" | "resend" | "reset";
export type AuthState = { error?: string; message?: string; showResend?: boolean; registrationEmail?: string };

const missingConfig = "Slow Dating chưa được cấu hình Supabase.";
const invalidLink = "Liên kết không hợp lệ hoặc đã hết hạn.";

export async function submitAuth(mode: AuthMode, _state: AuthState, form: FormData): Promise<AuthState> {
  if (!["login", "register", "forgot", "resend", "reset"].includes(mode)) return { error: "Yêu cầu không hợp lệ." };
  const supabase = await serverSupabase();
  if (!supabase) return { error: missingConfig };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (mode !== "reset" && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return { error: "Bạn nhập địa chỉ email hợp lệ nhé." };
  }
  if (mode === "register" || mode === "reset") {
    if (password.length < 8 || password.length > 128) return { error: "Mật khẩu cần từ 8 đến 128 ký tự." };
    if (password !== form.get("confirmation")) return { error: "Hai mật khẩu chưa khớp." };
  }

  if (mode === "login") {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error?.code === "email_not_confirmed") {
      return { error: "Bạn cần xác nhận email trước khi đăng nhập.", showResend: true };
    }
    if (error) return { error: error.status === 429 ? "Bạn thử lại sau ít phút nhé." : "Email hoặc mật khẩu chưa đúng." };
    (await cookies()).delete(recoveryCookie);
    redirect("/");
  }

  if (mode === "reset") {
    if (!(await hasRecovery(supabase))) return { error: invalidLink };
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { error: error.code === "same_password" ? "Bạn hãy chọn mật khẩu mới khác mật khẩu cũ." : "Chưa đổi được mật khẩu. Bạn thử lại nhé." };
    (await cookies()).delete(recoveryCookie);
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) await clearSupabaseCookies();
    redirect("/login?reset=done");
  }

  return requestAuthMail(mode, email, password);
}

export async function verifyEmail(_state: AuthState, form: FormData): Promise<AuthState> {
  const type = form.get("type");
  const token = form.get("token_hash");
  if ((type !== "email" && type !== "recovery") || typeof token !== "string" || !/^[\w-]{32,160}$/.test(token)) {
    return { error: invalidLink };
  }
  const supabase = await serverSupabase();
  if (!supabase) return { error: missingConfig };
  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: token });
  if (error || !data.session) return { error: invalidLink };
  if (type === "recovery") {
    if (!(await markRecovery(supabase, data.session.access_token))) return { error: invalidLink };
    redirect("/reset-password");
  }
  (await cookies()).delete(recoveryCookie);
  redirect("/");
}

export async function logout() {
  const supabase = await serverSupabase();
  await supabase?.auth.signOut({ scope: "local" });
  await clearSupabaseCookies();
  (await cookies()).delete(recoveryCookie);
  redirect("/login");
}
