import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isLetterId } from "../app/activity";
import type { Letter } from "../app/letters";
import type { ChatMessage, Partner } from "../app/matches";
import { isGender } from "../app/profile";
import { withMedia } from "./letter-images";

type MatchRow = {
  id: string;
  name: string;
  gender: string | null;
  avatar_path: string | null;
  created_at: string;
  last_body: string | null;
  last_mine: boolean | null;
  last_recalled?: boolean | null;
};
type MessageRow = {
  id: string; body: string; mine: boolean; created_at: string; image_width?: number | null; image_height?: number | null;
  edited_at?: string | null; recalled?: boolean | null; changed_at?: string | null;
};

export const isMatchId = isLetterId;

function partner(row: MatchRow): Partner {
  const file = row.avatar_path?.split("/").at(-1);
  return {
    matchId: row.id,
    name: row.name,
    gender: isGender(row.gender) ? row.gender : "female",
    // The partner's avatar sits in a private bucket, so it is served through the match.
    avatarUrl: file ? `/api/dao-hoang/${row.id}/anh?v=${file}` : null,
    matchedAt: row.created_at,
    // A photo sent without text has an empty body.
    lastMessage: row.last_body === null ? null : {
      body: row.last_recalled ? "Tin nhắn đã được thu hồi" : row.last_body || "Đã gửi một ảnh",
      mine: Boolean(row.last_mine),
    },
  };
}

export function chatMessage(row: MessageRow, matchId: string): ChatMessage {
  const message: ChatMessage = {
    id: row.id, body: row.body, mine: row.mine, createdAt: row.created_at, changedAt: row.changed_at ?? row.created_at,
  };
  if (row.recalled) message.recalled = true;
  if (row.edited_at && !row.recalled) message.editedAt = row.edited_at;
  if (row.image_width && row.image_height) {
    message.image = { id: row.id, url: `/api/dao-hoang/${matchId}/anh-tin/${row.id}`, width: row.image_width, height: row.image_height };
  }
  return message;
}

export async function listMatches(supabase: SupabaseClient) {
  const { data, error } = await supabase.rpc("slow_dating_my_matches")
    .order("last_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error("Không thể tải danh sách kết nối.");
  return (data as MatchRow[]).map(partner);
}

export async function findMatch(supabase: SupabaseClient, id: string) {
  if (!isMatchId(id)) return null;
  const { data, error } = await supabase.rpc("slow_dating_my_matches").eq("id", id).maybeSingle<MatchRow>();
  if (error) throw new Error("Không thể tải đảo hoang.");
  return data && { partner: partner(data), avatarPath: data.avatar_path };
}

/** The latest messages, or those sent, edited or recalled after `since`, oldest first. */
export async function readMessages(supabase: SupabaseClient, id: string, since?: string) {
  let query = supabase.rpc("slow_dating_chat", { target: id });
  if (since) {
    // Look a little further back so a message saved during the previous read is not skipped.
    query = query.gt("changed_at", new Date(Date.parse(since) - 5000).toISOString());
  }
  const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(200);
  if (error) throw new Error("Không thể tải tin nhắn.");
  return (data as MessageRow[]).reverse().map((row) => chatMessage(row, id));
}

type Comment = { id: string; body: string; mine: boolean };
export type PartnerLetter = Letter & { createdAt: string; likes: number; liked: boolean; comments: Comment[] };

/** The letters the partner has released into the bay, newest first, with their likes and comments. */
export async function partnerLetters(supabase: SupabaseClient, id: string): Promise<PartnerLetter[]> {
  if (!isMatchId(id)) return [];
  const [letters, feedback] = await Promise.all([
    supabase.rpc("slow_dating_partner_letters", { target: id })
      .order("created_at", { ascending: false }).order("id").limit(200),
    supabase.rpc("slow_dating_partner_feedback", { target: id }).limit(200),
  ]);
  if (letters.error) throw new Error("Không thể tải tâm sự.");
  // Letters still show, without counts, if the feedback function is not set up yet.
  const found = new Map((feedback.error ? [] : feedback.data as { post_id: string; likes: number; comments: Comment[] }[])
    .map(({ post_id, likes, comments }) => [post_id, { likes, comments }]));
  const rows = letters.data as { id: string; body: string; created_at: string }[];
  // The reader's own likes, so the like button starts in the right state.
  const mine = rows.length ? await supabase.from("slow_dating_reactions").select("post_id, liked")
    .in("post_id", rows.map(({ id }) => id)).eq("liked", true) : { data: [] };
  const liked = new Set((mine.data ?? []).map(({ post_id }) => post_id as string));
  const list = rows.map(({ id, body, created_at }) => ({
    id, body, createdAt: created_at, liked: liked.has(id), ...(found.get(id) ?? { likes: 0, comments: [] }),
  }));
  return withMedia(supabase, list);
}

export type MessageVersion = { body: string; writtenAt: string };

export async function messageHistory(supabase: SupabaseClient, id: string): Promise<MessageVersion[]> {
  const { data, error } = await supabase.rpc("slow_dating_message_history", { target: id });
  if (error) throw new Error("Không thể tải lịch sử chỉnh sửa.");
  return (data as { body: string; written_at: string }[]).map(({ body, written_at }) => ({ body, writtenAt: written_at }));
}
