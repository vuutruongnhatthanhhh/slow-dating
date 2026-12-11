import "server-only";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { cache } from "react";
import { type Gender } from "../app/letters";
import { type Interest, type Profile } from "../app/profile";
import { serverSupabase } from "./supabase/server";

type ProfileRow = {
  display_name: string | null;
  gender: Gender | null;
  interest: Interest | null;
  avatar_path: string | null;
};

export function avatarUrl(path: string | null) {
  return path ? `/api/profile/avatar/${path.split("/").at(-1)}` : null;
}

// Pages can load their data alongside the profile without checking the session twice.
export const authenticatedClient = cache(async () => {
  const supabase = await serverSupabase();
  if (!supabase) return null;
  const { data: { user }, error } = await supabase.auth.getUser();
  if (isAuthRetryableFetchError(error) || error?.status === 429) {
    throw new Error("Chưa thể kiểm tra phiên đăng nhập.", { cause: error });
  }
  return user?.email_confirmed_at ? { supabase, user } : null;
});

export async function account() {
  const auth = await authenticatedClient();
  if (!auth) return null;
  const { data, error } = await auth.supabase.from("profiles")
    .select("display_name, gender, interest, avatar_path").eq("id", auth.user.id).single<ProfileRow>();
  if (error || !data) throw new Error("Không thể tải hồ sơ Slow Dating.");
  return { ...auth, row: data };
}

export async function requireAccount() {
  const result = await account();
  if (!result) redirect("/login");
  return result;
}

export async function requireProfile() {
  const auth = await requireAccount();
  const { display_name, gender, interest, avatar_path } = auth.row;
  if (!display_name || !gender || !interest) redirect("/");
  const profile: Profile = { name: display_name, gender, interest, avatarUrl: avatarUrl(avatar_path) };
  return { ...auth, profile };
}
