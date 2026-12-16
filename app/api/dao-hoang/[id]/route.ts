import type { NextRequest } from "next/server";
import { authenticatedClient } from "../../../../lib/account";
import { isMatchId } from "../../../../lib/matches";
import { adminSupabase } from "../../../../lib/supabase/server";
import { messageImageBucket } from "../../../matches";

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
  // The photo rows go with the match, so their files are looked up first.
  const { data: paths } = await auth.supabase.rpc("slow_dating_match_image_paths", { target: id });
  const { error } = await auth.supabase.rpc("slow_dating_unmatch", { target: id });
  if (error) return Response.json({ error: "Chưa hủy được kết nối. Bạn thử lại nhé." }, { status: 502 });
  if (Array.isArray(paths) && paths.length) {
    await adminSupabase()?.storage.from(messageImageBucket).remove(paths).catch(() => null);
  }
  return new Response(null, { status: 204 });
}
