import { authenticatedClient } from "../../../lib/account";
import { listMatches } from "../../../lib/matches";

export async function GET() {
  const auth = await authenticatedClient();
  if (!auth) return Response.json({ error: "Bạn cần đăng nhập lại." }, { status: 401 });
  try {
    return Response.json({ matches: await listMatches(auth.supabase) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Chưa tải được kết nối." }, { status: 502 });
  }
}
