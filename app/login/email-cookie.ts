import "server-only";
import { cookies } from "next/headers";
import { verificationUrl } from "../../lib/supabase/config";

const loginEmailCookie = "slow-dating-last-login-email";

export async function lastLoginEmail() {
  return (await cookies()).get(loginEmailCookie)?.value;
}

export async function rememberLoginEmail(email: string) {
  (await cookies()).set(loginEmailCookie, email, {
    httpOnly: true,
    sameSite: "lax",
    secure: verificationUrl()?.protocol === "https:",
    path: "/",
    maxAge: 90 * 24 * 60 * 60,
  });
}
