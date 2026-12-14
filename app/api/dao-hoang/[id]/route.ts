import type { NextRequest } from "next/server";
import { authenticatedClient } from "../../../../lib/account";
import { isMatchId } from "../../../../lib/matches";

// Ends the match for both people.
export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 403 });
  }
  const { id } = await context.params;
  if (!isMatchId(id)) return Response.json({ error: "Không tìm thấy đảo." }, { status: 404 });
  const auth = await authenticatedClient();
  if (!auth) return Response.json({ error: "Bạn cần đăng nhập lại." }, { status: 401 });
  const { error } = await auth.supabase.rpc("slow_dating_unmatch", { target: id });
  if (error) return Response.json({ error: "Chưa hủy được kết nối. Bạn thử lại nhé." }, { status: 502 });
  return new Response(null, { status: 204 });
}
