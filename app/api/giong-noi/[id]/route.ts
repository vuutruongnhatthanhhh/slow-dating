import { authenticatedClient } from "../../../../lib/account";
import { adminSupabase } from "../../../../lib/supabase/server";
import { isLetterId } from "../../../activity";
import { letterVoiceBucket } from "../../../letters";

// Serves a letter's voice recording to those who may see the letter.
// Safari plays audio only from servers that answer byte ranges, so ranges are honoured.
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isLetterId(id)) return new Response(null, { status: 404 });
  const auth = await authenticatedClient();
  if (!auth) return new Response(null, { status: 401 });
  const { data: file } = await auth.supabase.rpc("slow_dating_voice_file", { target: id }).maybeSingle<{ path: string; mime: string }>();
  const admin = adminSupabase();
  if (!file || !admin) return new Response(null, { status: 404 });
  const { data, error } = await admin.storage.from(letterVoiceBucket).download(file.path);
  if (!data || error) return new Response(null, { status: 404 });

  const bytes = new Uint8Array(await data.arrayBuffer());
  const headers = {
    "Content-Type": file.mime,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    // A recording never changes under the same letter.
    "Cache-Control": "private, max-age=31536000, immutable",
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (!range || (!range[1] && !range[2])) {
    return new Response(bytes, { headers: { ...headers, "Content-Length": String(bytes.length) } });
  }
  const size = bytes.length;
  // "bytes=-N" asks for the last N bytes.
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
  }
  return new Response(bytes.subarray(start, end + 1), {
    status: 206,
    headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
  });
}
