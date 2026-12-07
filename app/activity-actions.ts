"use server";

import { revalidatePath } from "next/cache";
import { authenticatedClient } from "../lib/account";
import { readRows } from "../lib/activity";
import { letters } from "./letters";

const needsLogin = "Bạn cần đăng nhập lại để tiếp tục.";
const validLetters = new Set(letters.map(({ id }) => id));

export async function saveSentLetter(body: string) {
  const auth = await authenticatedClient();
  if (!auth) return { error: needsLogin };
  if (typeof body !== "string" || !body.trim()) return { error: "Bạn viết vài dòng trước khi gửi nhé." };
  const { error } = await auth.supabase.from("slow_dating_posts").insert({ body: body.trim() });
  if (error) return { error: "Chưa gửi được lá thư. Bạn thử lại nhé." };
  revalidatePath("/trang-ca-nhan");
  const { count } = await auth.supabase.from("slow_dating_posts").select("id", { count: "exact", head: true });
  return { count };
}

export async function loadReaction(id: string) {
  const auth = await authenticatedClient();
  if (!auth || !validLetters.has(id)) return { error: needsLogin };
  try {
    const [flags, comments] = await Promise.all([
      auth.supabase.from("slow_dating_reactions").select("liked, connected").eq("letter_id", id).maybeSingle(),
      readRows<{ body: string }>((start, end) => auth.supabase.from("slow_dating_comments").select("body")
        .eq("letter_id", id).order("created_at").order("id").range(start, end)),
    ]);
    if (flags.error) return { error: "Chưa tải được lượt tương tác." };
    return { reaction: { liked: flags.data?.liked ?? false, connected: flags.data?.connected ?? false, comments: comments.map(({ body }) => body) } };
  } catch {
    return { error: "Chưa tải được lượt tương tác." };
  }
}

export async function setReactionFlag(id: string, key: "liked" | "connected", value: boolean) {
  const auth = await authenticatedClient();
  if (!auth || !validLetters.has(id)) return { error: needsLogin };
  if ((key !== "liked" && key !== "connected") || typeof value !== "boolean") return { error: "Yêu cầu không hợp lệ." };
  const { error } = await auth.supabase.from("slow_dating_reactions")
    .upsert({ user_id: auth.user.id, letter_id: id, [key]: value }, { onConflict: "user_id,letter_id" });
  if (error) return { error: "Chưa lưu được tương tác. Bạn thử lại nhé." };
  revalidatePath("/trang-ca-nhan");
  return {};
}

export async function sendLetterComment(id: string, body: string) {
  const auth = await authenticatedClient();
  if (!auth || !validLetters.has(id)) return { error: needsLogin };
  if (typeof body !== "string" || !body.trim()) return { error: "Bạn nhập bình luận trước khi gửi nhé." };
  const comment = body.trim();
  const { error } = await auth.supabase.from("slow_dating_comments").insert({ letter_id: id, body: comment });
  if (error) return { error: "Chưa gửi được bình luận. Bạn thử lại nhé." };
  revalidatePath("/trang-ca-nhan");
  return { comment };
}
