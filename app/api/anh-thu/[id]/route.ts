import { authenticatedClient } from "../../../../lib/account";
import { adminSupabase } from "../../../../lib/supabase/server";
import { isLetterId } from "../../../activity";
import { letterImageBucket } from "../../../letters";

// Serves a letter photo to its author and to the people who caught the letter.
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isLetterId(id)) return new Response(null, { status: 404 });
  const auth = await authenticatedClient();
  if (!auth) return new Response(null, { status: 401 });
  const { data: path } = await auth.supabase.rpc("slow_dating_image_path", { target: id });
  const admin = adminSupabase();
  if (typeof path !== "string" || !admin) return new Response(null, { status: 404 });
  const { data, error } = await admin.storage.from(letterImageBucket).download(path);
  if (!data || error) return new Response(null, { status: 404 });
  return new Response(data, {
    // A photo never changes under the same id.
    headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
