import type { NextRequest } from "next/server";
import { authenticatedClient } from "../../../../../../lib/account";
import { chatMessage, findMatch, isMatchId } from "../../../../../../lib/matches";
import { adminSupabase } from "../../../../../../lib/supabase/server";
import { messageImageBucket, messageMaxLength } from "../../../../../matches";

type Params = { params: Promise<{ id: string; message: string }> };
const noStore = { "Cache-Control": "private, no-store" };

async function start(request: NextRequest, context: Params) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    return { failure: Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 403 }) };
  }
  const { id, message } = await context.params;
  if (!isMatchId(id) || !isMatchId(message)) return { failure: Response.json({ error: "Không tìm thấy tin nhắn." }, { status: 404 }) };
  const auth = await authenticatedClient();
  if (!auth) return { failure: Response.json({ error: "Bạn cần đăng nhập lại." }, { status: 401 }) };
  return { id, message, auth };
}

/** Maps a database refusal to an answer; 410 tells the island that the match has ended. */
async function refusal(code: string | undefined, supabase: Parameters<typeof findMatch>[0], id: string, fallback: string) {
  if (code === "42501") return Response.json({ error: "Bạn chỉ sửa hoặc thu hồi được tin nhắn của mình." }, { status: 403 });
  if (code === "P0002") {
    const match = await findMatch(supabase, id).catch(() => null);
    return match
      ? Response.json({ error: "Không tìm thấy tin nhắn." }, { status: 404 })
      : Response.json({ error: "Kết nối đã kết thúc." }, { status: 410 });
  }
  return Response.json({ error: fallback }, { status: 502 });
}

// Edits the wording of one's own message; the earlier wording is kept in its history.
export async function PATCH(request: NextRequest, context: Params) {
  const begun = await start(request, context);
  if ("failure" in begun) return begun.failure;
  const { id, message, auth } = begun;
  const input: unknown = await request.json().catch(() => null);
  if (typeof input !== "object" || !input || !("body" in input) || typeof input.body !== "string") {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  }
  const body = input.body.trim();
  if (body.length > messageMaxLength) return Response.json({ error: `Tin nhắn tối đa ${messageMaxLength} ký tự.` }, { status: 400 });
  const { data, error } = await auth.supabase.rpc("slow_dating_edit_message", { target: message, message: body })
    .maybeSingle<Parameters<typeof chatMessage>[0]>();
  if (error?.code === "23514") return Response.json({ error: "Bạn nhập tin nhắn trước khi lưu nhé." }, { status: 400 });
  if (error?.code === "55000") return Response.json({ error: "Mỗi tin nhắn chỉ được chỉnh sửa một lần." }, { status: 400 });
  if (error?.code === "0A000") {
    return Response.json({ error: "Tin nhắn có ảnh chỉ thu hồi được, không chỉnh sửa được." }, { status: 400 });
  }
  if (error) return refusal(error.code, auth.supabase, id, "Chưa sửa được tin nhắn. Bạn thử lại nhé.");
  if (!data) return Response.json({ error: "Không tìm thấy tin nhắn." }, { status: 404 });
  return Response.json({ message: chatMessage(data, id) }, { headers: noStore });
}

// Recalls one's own message for both people. Its photo file is removed.
export async function DELETE(request: NextRequest, context: Params) {
  const begun = await start(request, context);
  if ("failure" in begun) return begun.failure;
  const { id, message, auth } = begun;
  const { data: path, error } = await auth.supabase.rpc("slow_dating_recall_message", { target: message });
  if (error) return refusal(error.code, auth.supabase, id, "Chưa thu hồi được tin nhắn. Bạn thử lại nhé.");
  if (typeof path === "string") await adminSupabase()?.storage.from(messageImageBucket).remove([path]).catch(() => null);
  return new Response(null, { status: 204 });
}
