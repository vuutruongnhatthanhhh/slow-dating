import { authenticatedClient } from "../../../../../lib/account";
import { avatarBucket } from "../../../../profile";

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  if (!/^[0-9a-f-]{36}\.webp$/.test(file)) return new Response(null, { status: 404 });
  const auth = await authenticatedClient();
  if (!auth) return new Response(null, { status: 401 });
  const { data, error } = await auth.supabase.storage.from(avatarBucket).download(`${auth.user.id}/${file}`);
  if (!data || error) return new Response(null, { status: 404 });
  return new Response(data, {
    headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
  });
}
