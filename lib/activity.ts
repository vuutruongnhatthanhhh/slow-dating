import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emptyReaction, type ProfileLetter, type Reactions } from "../app/activity";
import type { Letter } from "../app/letters";
import { withImages } from "./letter-images";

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
  const [posts, letters, caught, flags, comments, incoming] = await Promise.all([
    readRows<Letter & { published: boolean }>((start, end) => supabase.from("slow_dating_posts")
      .select("id, body, published").order("created_at", { ascending: false }).order("id").range(start, end)),
    readRows<Letter>((start, end) => supabase.rpc("slow_dating_activity_letters").order("id").range(start, end)),
    readRows<Letter>((start, end) => supabase.rpc("slow_dating_caught_letters")
      .order("caught_at", { ascending: false }).order("id").range(start, end)),
    readRows<{ post_id: string; liked: boolean; connected: boolean }>((start, end) => supabase.from("slow_dating_reactions")
      .select("post_id, liked, connected").not("post_id", "is", null).order("post_id").range(start, end)),
    readRows<Letter & { post_id: string }>((start, end) => supabase.from("slow_dating_comments")
      .select("post_id, id, body").not("post_id", "is", null).order("created_at").order("id").range(start, end)),
    readRows<Pick<ProfileLetter, "likes" | "connections" | "comments"> & { post_id: string }>((start, end) =>
      supabase.rpc("slow_dating_incoming_feedback").order("post_id").range(start, end)),
  ]);
  const reactions: Reactions = {};
  for (const { post_id, liked, connected } of flags) reactions[post_id] = { liked, connected, comments: [] };
  for (const { post_id, id, body } of comments) {
    reactions[post_id] ??= { ...emptyReaction, comments: [] };
    reactions[post_id].comments.push({ id, body, mine: true });
  }
  const feedback = new Map(incoming.map(({ post_id, likes, connections, comments }) => [post_id, { likes, connections, comments }]));
  const profilePosts = posts.map((post) => ({
    ...post,
    ...(feedback.get(post.id) ?? { likes: 0, connections: 0, comments: [] }),
  }));
  const [postsWithImages, lettersWithImages, caughtWithImages] = await Promise.all([
    withImages(supabase, profilePosts), withImages(supabase, letters), withImages(supabase, caught),
  ]);
  return { posts: postsWithImages, letters: lettersWithImages, caught: caughtWithImages, reactions };
}
