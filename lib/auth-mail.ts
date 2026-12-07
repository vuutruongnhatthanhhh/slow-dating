import "server-only";
import { sendAuthMail, smtpConfig } from "./mailer";
import { verificationUrl } from "./supabase/config";
import { adminSupabase } from "./supabase/server";

type MailRequest = "register" | "resend" | "forgot";

const confirmationMessage = "Nếu tài khoản cần xác nhận, bạn sẽ nhận được thư xác nhận Slow Dating.";
const recoveryMessage = "Nếu email có tài khoản, bạn sẽ nhận được liên kết đặt lại mật khẩu.";

export async function requestAuthMail(mode: MailRequest, email: string, password: string) {
  const admin = adminSupabase();
  const config = smtpConfig();
  const link = verificationUrl();
  if (!admin || !config || !link) return { error: "Slow Dating chưa được cấu hình để gửi email." };

  const kind = mode === "forgot" ? "recovery" : "signup";
  const generic = mode === "register"
    ? { registrationEmail: email }
    : { message: kind === "recovery" ? recoveryMessage : confirmationMessage };
  const slot = await admin.rpc("slow_dating_take_auth_mail_slot", { recipient: email, purpose: kind });
  if (slot.error) {
    if (slot.error.code === "PGRST202") {
      console.error("Supabase cannot find the Auth mail quota RPC. Run supabase/migrations/0002_auth_mail_limits.sql in the configured project.");
      return { error: process.env.NODE_ENV === "development"
        ? "Supabase chưa nhận migration 0002_auth_mail_limits.sql. Chạy file này trong SQL Editor rồi thử lại."
        : "Tính năng gửi thư đang chờ cấu hình. Bạn thử lại sau nhé." };
    }
    console.error("Slow Dating could not reserve an Auth mail slot.", slot.error.code);
    return { error: "Chưa thể xử lý yêu cầu gửi thư. Bạn thử lại sau nhé." };
  }
  if (slot.data !== true) return { error: "Bạn đợi một chút rồi gửi lại nhé." };

  const { data, error } = await admin.auth.admin.generateLink(kind === "recovery" ? {
    type: "recovery", email, options: { redirectTo: link.href },
  } : {
    // GoTrue can renew an unconfirmed account's signup token without a password.
    // An empty password prevents a resend from creating a new account.
    type: "signup", email, password: mode === "register" ? password : "",
    options: { redirectTo: link.href },
  });

  if (error) {
    if (mode !== "register" || error.code === "user_already_exists" || error.code === "email_exists") return generic;
    return { error: "Chưa đăng ký được. Bạn kiểm tra email, mật khẩu rồi thử lại nhé." };
  }

  const token = data.properties?.hashed_token;
  if (!token) return mode === "register"
    ? { error: "Chưa tạo được liên kết xác nhận. Bạn thử lại sau nhé." }
    : generic;
  link.searchParams.set("type", kind === "signup" ? "email" : "recovery");
  link.searchParams.set("token_hash", token);

  try {
    await sendAuthMail(config, email, kind, link);
  } catch (error) {
    const code = error instanceof Error && "code" in error ? error.code : "UNKNOWN";
    console.error("Slow Dating could not deliver an Auth email.", code);
    if (mode === "register") return { error: "Chưa gửi được thư xác nhận. Bạn có thể yêu cầu gửi lại thư.", showResend: true };
  }
  return generic;
}
