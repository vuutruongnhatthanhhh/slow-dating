import { authenticatedClient } from "../../../../../lib/account";
import { findMatch } from "../../../../../lib/matches";
import { adminSupabase } from "../../../../../lib/supabase/server";
import { avatarBucket } from "../../../../profile";

// Serves the avatar of the person on the other side of a match.
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const auth = await authenticatedClient();
  if (!auth) return new Response(null, { status: 401 });
  const match = await findMatch(auth.supabase, id).catch(() => null);
  const admin = adminSupabase();
  if (!match?.avatarPath || !admin) return new Response(null, { status: 404 });
  const { data, error } = await admin.storage.from(avatarBucket).download(match.avatarPath);
  if (!data || error) return new Response(null, { status: 404 });
  return new Response(data, {
    headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600" },
  });
}
