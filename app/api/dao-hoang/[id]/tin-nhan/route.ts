import type { NextRequest } from "next/server";
import { authenticatedClient } from "../../../../../lib/account";
import { chatMessage, findMatch, isMatchId, readMessages } from "../../../../../lib/matches";
import { messageMaxLength } from "../../../../matches";

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isMatchId(id)) return Response.json({ error: "Không tìm thấy đảo." }, { status: 404 });
  const since = request.nextUrl.searchParams.get("sau");
  if (since !== null && Number.isNaN(Date.parse(since))) return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 400 });
  const auth = await authenticatedClient();
  if (!auth) return Response.json({ error: "Bạn cần đăng nhập lại." }, { status: 401 });
  try {
    const [match, messages] = await Promise.all([findMatch(auth.supabase, id), readMessages(auth.supabase, id, since ?? undefined)]);
    // 410 tells the island that the match has ended.
    if (!match) return Response.json({ error: "Kết nối đã kết thúc." }, { status: 410, headers: noStore });
    return Response.json({ messages }, { headers: noStore });
  } catch {
    return Response.json({ error: "Chưa tải được tin nhắn." }, { status: 502 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) {
    return Response.json({ error: "Yêu cầu không hợp lệ." }, { status: 403 });
  }
  const { id } = await context.params;
  if (!isMatchId(id)) return Response.json({ error: "Không tìm thấy đảo." }, { status: 404 });
  const input: unknown = await request.json().catch(() => null);
  const body = typeof input === "object" && input && "body" in input && typeof input.body === "string" ? input.body.trim() : "";
  if (!body) return Response.json({ error: "Bạn nhập tin nhắn trước khi gửi nhé." }, { status: 400 });
  if (body.length > messageMaxLength) {
    return Response.json({ error: `Tin nhắn tối đa ${messageMaxLength} ký tự.` }, { status: 400 });
  }
  const auth = await authenticatedClient();
  if (!auth) return Response.json({ error: "Bạn cần đăng nhập lại." }, { status: 401 });
  const { data, error } = await auth.supabase.rpc("slow_dating_send_message", { target: id, message: body })
    .single<{ id: string; body: string; mine: boolean; created_at: string }>();
  if (error?.code === "42501") return Response.json({ error: "Kết nối đã kết thúc." }, { status: 410 });
  if (error || !data) return Response.json({ error: "Chưa gửi được tin nhắn. Bạn thử lại nhé." }, { status: 502 });
  return Response.json({ message: chatMessage(data) }, { headers: noStore });
}
