"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { authenticatedClient } from "../lib/account";
import { readRows } from "../lib/activity";
import { processLetterImages, storeLetterImages, withMedia, type ProcessedImage } from "../lib/letter-images";
import { processLetterVoice, storeLetterVoice, type ProcessedVoice } from "../lib/letter-voice";
import { adminSupabase } from "../lib/supabase/server";
import { isLetterId, type LetterComment } from "./activity";
import { letterImageBucket, letterVoiceBucket, type Letter } from "./letters";

async function postMatch(supabase: SupabaseClient, post: string) {
  const { data } = await supabase.rpc("slow_dating_post_match", { target: post }).maybeSingle<{ id: string }>();
  return data?.id ?? null;
}

const needsLogin = "Bạn cần đăng nhập lại để tiếp tục.";
const unavailable = "Lá thư này hiện không mở được.";

export async function catchLetter() {
  const auth = await authenticatedClient();
  if (!auth) return { error: needsLogin };
  const { data, error } = await auth.supabase.rpc("slow_dating_catch_letter").maybeSingle<Letter & { bottle_count: number }>();
  if (error) return { error: "Chưa câu được thư. Bạn thử lại nhé." };
  const [letter = null] = data ? await withMedia(auth.supabase, [{ id: data.id, body: data.body }]) : [];
  return { letter, remaining: data ? data.bottle_count - 1 : 0 };
}

export async function saveSentLetter(form: FormData) {
  const auth = await authenticatedClient();
  if (!auth) return { error: needsLogin };
  const text = form.get("body");
  const body = typeof text === "string" ? text.trim() : "";
  const files = form.getAll("images").filter((file): file is File => file instanceof File && file.size > 0);
  const recording = form.get("voice");
  const hasVoice = recording instanceof File && recording.size > 0;
  if (!body && !hasVoice) return { error: "Bạn viết vài dòng hoặc thu giọng nói trước khi gửi nhé." };

  // Photos and the recording are checked before the letter is saved, so a bad file never leaves a half-sent letter.
  const admin = files.length || hasVoice ? adminSupabase() : null;
  let images: ProcessedImage[] = [];
  let voice: ProcessedVoice | null = null;
  if (files.length || hasVoice) {
    if (!admin) return { error: "Tính năng gửi ảnh và giọng nói đang chờ cấu hình Supabase Storage." };
  }
  if (files.length) {
    const processed = await processLetterImages(files);
    if ("error" in processed) return { error: processed.error };
    images = processed.images;
  }
  if (hasVoice) {
    const processed = await processLetterVoice(recording, form.get("voiceDuration"));
    if ("error" in processed) return { error: processed.error };
    voice = processed;
  }

  // A letter with no text is saved with the secret key, since the recording checked above is all there is to it.
  const { data: post, error } = await (body
    ? auth.supabase.from("slow_dating_posts").insert({ body, published: true })
    : admin!.from("slow_dating_posts").insert({ user_id: auth.user.id, body: "", published: true })
  ).select("id").single<{ id: string }>();
  if (error || !post) return { error: "Chưa gửi được lá thư. Bạn thử lại nhé." };
  if (admin && voice) {
    const voicePath = await storeLetterVoice(admin, post.id, voice);
    if (!voicePath) {
      await admin.from("slow_dating_posts").delete().eq("id", post.id);
      return { error: "Chưa tải được bản ghi giọng nói. Bạn thử gửi lại nhé." };
    }
    if (images.length && !(await storeLetterImages(admin, post.id, images))) {
      await admin.storage.from(letterVoiceBucket).remove([voicePath]);
      await admin.from("slow_dating_posts").delete().eq("id", post.id);
      return { error: "Chưa tải được ảnh lên. Bạn thử gửi lại nhé." };
    }
  } else if (admin && images.length && !(await storeLetterImages(admin, post.id, images))) {
    await admin.from("slow_dating_posts").delete().eq("id", post.id);
    return { error: "Chưa tải được ảnh lên. Bạn thử gửi lại nhé." };
  }
  revalidatePath("/trang-ca-nhan");
  const { count } = await auth.supabase.from("slow_dating_posts").select("id", { count: "exact", head: true }).eq("published", true);
  return { count };
}

export async function publishSavedLetter(_state: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const auth = await authenticatedClient();
  if (!auth) return { error: needsLogin };
  const id = form.get("letter");
  if (!isLetterId(id)) return { error: unavailable };

  const { data, error } = await auth.supabase.from("slow_dating_posts").update({ published: true })
    .eq("id", id).eq("user_id", auth.user.id).select("id").maybeSingle();
  if (error || !data) return { error: "Chưa thả được lá thư. Bạn thử lại nhé." };
  revalidatePath("/trang-ca-nhan");
  revalidatePath("/game");
  return {};
}

export async function deleteOwnLetter(id: string): Promise<{ error?: string }> {
  const auth = await authenticatedClient();
  if (!auth) return { error: needsLogin };
  if (!isLetterId(id)) return { error: unavailable };
  // The recording's row goes with the letter, so its path is looked up first.
  const { data: voiceFile } = await auth.supabase.rpc("slow_dating_voice_file", { target: id }).maybeSingle<{ path: string }>();
  const { data, error } = await auth.supabase.rpc("slow_dating_delete_post", { target: id });
  if (error) return { error: "Chưa xóa được tâm sự. Bạn thử lại nhé." };
  if (!Array.isArray(data)) return { error: "Không tìm thấy tâm sự này." };
  // The photo and voice rows are gone with the letter. Files that fail to delete can no longer be reached.
  const admin = adminSupabase();
  await Promise.all([
    data.length ? admin?.storage.from(letterImageBucket).remove(data).catch(() => null) : null,
    voiceFile ? admin?.storage.from(letterVoiceBucket).remove([voiceFile.path]).catch(() => null) : null,
  ]);
  revalidatePath("/trang-ca-nhan");
  revalidatePath("/game");
  return {};
}

export async function loadReaction(id: string) {
  const auth = await authenticatedClient();
  if (!auth) return { error: needsLogin };
  if (!isLetterId(id)) return { error: unavailable };
  try {
    const [flags, matchId, comments] = await Promise.all([
      auth.supabase.from("slow_dating_reactions").select("liked, connected").eq("post_id", id).maybeSingle(),
      postMatch(auth.supabase, id),
      readRows<LetterComment>((start, end) => auth.supabase.rpc("slow_dating_letter_comments", { target: id })
        .order("created_at").order("id").range(start, end)),
    ]);
    if (flags.error) return { error: "Chưa tải được lượt tương tác." };
    return { reaction: {
      liked: flags.data?.liked ?? false,
      connected: flags.data?.connected ?? false,
      comments: comments.map(({ id, body, mine }) => ({ id, body, mine })),
    }, matchId };
  } catch {
    return { error: "Chưa tải được lượt tương tác." };
  }
}

export async function setReactionFlag(id: string, key: "liked" | "connected", value: boolean) {
  const auth = await authenticatedClient();
  if (!auth) return { error: needsLogin };
  if (!isLetterId(id)) return { error: unavailable };
  if ((key !== "liked" && key !== "connected") || typeof value !== "boolean") return { error: "Yêu cầu không hợp lệ." };
  const { error } = await auth.supabase.from("slow_dating_reactions")
    .upsert({ user_id: auth.user.id, letter_id: id, [key]: value }, { onConflict: "user_id,letter_id" });
  if (error) return { error: "Chưa lưu được tương tác. Bạn thử lại nhé." };
  revalidatePath("/trang-ca-nhan");
  // A connection request can complete a match when the author already asked to connect.
  return { matchId: key === "connected" && value ? await postMatch(auth.supabase, id) : null };
}

export async function sendLetterComment(id: string, body: string) {
  const auth = await authenticatedClient();
  if (!auth) return { error: needsLogin };
  if (!isLetterId(id)) return { error: unavailable };
  if (typeof body !== "string" || !body.trim()) return { error: "Bạn nhập bình luận trước khi gửi nhé." };
  const { data, error } = await auth.supabase.from("slow_dating_comments").insert({ letter_id: id, body: body.trim() })
    .select("id, body").single<Letter>();
  if (error || !data) return { error: "Chưa gửi được bình luận. Bạn thử lại nhé." };
  revalidatePath("/trang-ca-nhan");
  return { comment: { ...data, mine: true } };
}
