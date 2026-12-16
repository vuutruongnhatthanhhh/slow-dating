import { authenticatedClient } from "../../../../../../lib/account";
import { isMatchId } from "../../../../../../lib/matches";
import { adminSupabase } from "../../../../../../lib/supabase/server";
import { messageImageBucket } from "../../../../../matches";

// Serves a photo sent on the island, only to the two people in the match.
export async function GET(_request: Request, context: { params: Promise<{ id: string; message: string }> }) {
  const { id, message } = await context.params;
  if (!isMatchId(id) || !isMatchId(message)) return new Response(null, { status: 404 });
  const auth = await authenticatedClient();
  if (!auth) return new Response(null, { status: 401 });
  const { data: path } = await auth.supabase.rpc("slow_dating_message_image", { target: message });
  const admin = adminSupabase();
  // The path always starts with the match it was sent in.
  if (typeof path !== "string" || !path.startsWith(`${id}/`) || !admin) return new Response(null, { status: 404 });
  const { data, error } = await admin.storage.from(messageImageBucket).download(path);
  if (!data || error) return new Response(null, { status: 404 });
  return new Response(data, {
    // A photo never changes under the same message.
    headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
