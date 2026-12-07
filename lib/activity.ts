import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyReaction, type Reactions } from "../app/activity";

type RowPage<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

export async function readRows<T>(query: (start: number, end: number) => RowPage<T>): Promise<T[]> {
  const result: T[] = [];
  const pageSize = 250;
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await query(start, start + pageSize - 1);
    if (error || !data) throw new Error("Không thể tải hoạt động Slow Dating.");
    result.push(...data);
    if (data.length < pageSize) return result;
  }
}

export async function profileActivity(supabase: SupabaseClient) {
  const [posts, flags, comments] = await Promise.all([
    readRows<{ body: string }>((start, end) => supabase.from("slow_dating_posts").select("body").order("created_at").order("id").range(start, end)),
    supabase.from("slow_dating_reactions").select("letter_id, liked, connected"),
    readRows<{ letter_id: string; body: string }>((start, end) => supabase.from("slow_dating_comments").select("letter_id, body").order("created_at").order("id").range(start, end)),
  ]);
  if (flags.error) throw new Error("Không thể tải lượt tương tác Slow Dating.");
  const reactions: Reactions = {};
  for (const { letter_id, liked, connected } of flags.data) reactions[letter_id] = { liked, connected, comments: [] };
  for (const { letter_id, body } of comments) {
    reactions[letter_id] ??= { ...emptyReaction, comments: [] };
    reactions[letter_id].comments.push(body);
  }
  return { posts: posts.map(({ body }) => body), reactions };
}
