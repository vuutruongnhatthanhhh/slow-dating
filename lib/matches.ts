import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isLetterId } from "../app/activity";
import type { ChatMessage, Partner } from "../app/matches";
import { isGender } from "../app/profile";

type MatchRow = {
  id: string;
  name: string;
  gender: string | null;
  avatar_path: string | null;
  created_at: string;
  last_body: string | null;
  last_mine: boolean | null;
};
type MessageRow = { id: string; body: string; mine: boolean; created_at: string };

export const isMatchId = isLetterId;

function partner(row: MatchRow): Partner {
  const file = row.avatar_path?.split("/").at(-1);
  return {
    matchId: row.id,
    name: row.name,
    gender: isGender(row.gender) ? row.gender : "female",
    // The partner's avatar sits in a private bucket, so it is served through the match.
    avatarUrl: file ? `/api/dao-hoang/${row.id}/anh?v=${file}` : null,
    lastMessage: row.last_body === null ? null : { body: row.last_body, mine: Boolean(row.last_mine) },
  };
}

export function chatMessage(row: MessageRow): ChatMessage {
  return { id: row.id, body: row.body, mine: row.mine, createdAt: row.created_at };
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

/** The latest messages, or those after `since`, oldest first. */
export async function readMessages(supabase: SupabaseClient, id: string, since?: string) {
  let query = supabase.rpc("slow_dating_match_messages", { target: id });
  if (since) {
    // Look a little further back so a message saved during the previous read is not skipped.
    query = query.gt("created_at", new Date(Date.parse(since) - 5000).toISOString());
  }
  const { data, error } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(200);
  if (error) throw new Error("Không thể tải tin nhắn.");
  return (data as MessageRow[]).reverse().map(chatMessage);
}
