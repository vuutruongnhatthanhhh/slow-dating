import { authenticatedClient } from "../../../../../../../lib/account";
import { isMatchId, messageHistory } from "../../../../../../../lib/matches";

// Earlier wordings of an edited message, for either person in the match.
export async function GET(_request: Request, context: { params: Promise<{ id: string; message: string }> }) {
  const { id, message } = await context.params;
  if (!isMatchId(id) || !isMatchId(message)) return Response.json({ error: "Không tìm thấy tin nhắn." }, { status: 404 });
  const auth = await authenticatedClient();
  if (!auth) return Response.json({ error: "Bạn cần đăng nhập lại." }, { status: 401 });
  try {
    const versions = await messageHistory(auth.supabase, message);
    return Response.json({ versions }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Chưa tải được lịch sử chỉnh sửa." }, { status: 502 });
  }
}
