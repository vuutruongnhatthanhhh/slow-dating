import type { NextRequest } from "next/server";
import { authenticatedClient } from "../../../../../lib/account";
import { randomUUID } from "node:crypto";
import { processLetterImages } from "../../../../../lib/letter-images";
import { chatMessage, findMatch, isMatchId, readMessages } from "../../../../../lib/matches";
import { adminSupabase } from "../../../../../lib/supabase/server";
import { messageImageBucket, messageMaxLength } from "../../../../matches";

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

  // Text comes as JSON; a photo, with optional text, comes as a form.
  let body = "";
  let photo: File | null = null;
  if ((request.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
    const form = await request.formData().catch(() => null);
    const text = form?.get("body");
    const file = form?.get("image");
    body = typeof text === "string" ? text.trim() : "";
    photo = file instanceof File && file.size > 0 ? file : null;
  } else {
    const input: unknown = await request.json().catch(() => null);
    body = typeof input === "object" && input && "body" in input && typeof input.body === "string" ? input.body.trim() : "";
  }
  if (!body && !photo) return Response.json({ error: "Bạn nhập tin nhắn trước khi gửi nhé." }, { status: 400 });
  if (body.length > messageMaxLength) {
    return Response.json({ error: `Tin nhắn tối đa ${messageMaxLength} ký tự.` }, { status: 400 });
  }
  const auth = await authenticatedClient();
  if (!auth) return Response.json({ error: "Bạn cần đăng nhập lại." }, { status: 401 });

  if (!photo) {
    const { data, error } = await auth.supabase.rpc("slow_dating_send_message", { target: id, message: body })
      .single<{ id: string; body: string; mine: boolean; created_at: string }>();
    if (error?.code === "42501") return Response.json({ error: "Kết nối đã kết thúc." }, { status: 410 });
    if (error || !data) return Response.json({ error: "Chưa gửi được tin nhắn. Bạn thử lại nhé." }, { status: 502 });
    return Response.json({ message: chatMessage(data, id) }, { headers: noStore });
  }

  const admin = adminSupabase();
  if (!admin) return Response.json({ error: "Tính năng gửi ảnh đang chờ cấu hình Supabase Storage." }, { status: 503 });
  const processed = await processLetterImages([photo]);
  if ("error" in processed) return Response.json({ error: processed.error }, { status: 400 });
  // Only someone in this match may post to it; the check runs as the sender.
  const match = await findMatch(auth.supabase, id).catch(() => null);
  if (!match) return Response.json({ error: "Kết nối đã kết thúc." }, { status: 410 });

  const [image] = processed.images;
  const path = `${id}/${randomUUID()}.webp`;
  const storage = admin.storage.from(messageImageBucket);
  const { error: uploadError } = await storage.upload(path, image.webp, { contentType: "image/webp" });
  if (uploadError) return Response.json({ error: "Chưa tải được ảnh lên. Bạn thử lại nhé." }, { status: 502 });
  const { data, error } = await admin.from("slow_dating_messages")
    .insert({ match_id: id, sender_id: auth.user.id, body, image_path: path, image_width: image.width, image_height: image.height })
    .select("id, body, created_at, image_width, image_height, changed_at")
    .single<{ id: string; body: string; created_at: string; image_width: number; image_height: number; changed_at: string }>();
  if (error || !data) {
    await storage.remove([path]);
    // The match was removed between the check and the insert.
    if (error?.code === "23503") return Response.json({ error: "Kết nối đã kết thúc." }, { status: 410 });
    return Response.json({ error: "Chưa gửi được ảnh. Bạn thử lại nhé." }, { status: 502 });
  }
  return Response.json({ message: chatMessage({ ...data, mine: true }, id) }, { headers: noStore });
}
