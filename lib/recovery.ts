import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { verificationUrl } from "./supabase/config";

export const recoveryCookie = "slow-dating-recovery";

export async function markRecovery(supabase: SupabaseClient, accessToken: string) {
  const { data } = await supabase.auth.getClaims(accessToken);
  const sessionId = data?.claims.session_id;
  if (typeof sessionId !== "string") return false;
  (await cookies()).set(recoveryCookie, sessionId, {
    httpOnly: true, sameSite: "lax", secure: verificationUrl()?.protocol === "https:",
    path: "/", maxAge: 900,
  });
  return true;
}

export async function hasRecovery(supabase: SupabaseClient) {
  const marker = (await cookies()).get(recoveryCookie)?.value;
  if (!marker) return false;
  const { data } = await supabase.auth.getClaims();
  return data?.claims.session_id === marker;
}
