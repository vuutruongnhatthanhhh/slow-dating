import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { letterVoiceBucket, maxVoiceSeconds, type LetterVoiceClip } from "../app/letters";

const maxVoiceBytes = 8 * 1024 * 1024;
const extensions = { "audio/mp4": "m4a", "audio/webm": "webm", "audio/ogg": "ogg" } as const;
export type VoiceMime = keyof typeof extensions;
export type ProcessedVoice = { bytes: Buffer; mime: VoiceMime; durationMs: number };

/** Tells the container from the file's first bytes, whatever type the browser claimed. */
function sniff(bytes: Buffer): VoiceMime | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "audio/webm";
  if (bytes.subarray(0, 4).toString("latin1") === "OggS") return "audio/ogg";
  if (bytes.subarray(4, 8).toString("latin1") === "ftyp") return "audio/mp4";
  return null;
}

export async function processLetterVoice(file: File, duration: unknown): Promise<ProcessedVoice | { error: string }> {
  if (file.size > maxVoiceBytes) return { error: "Bản ghi tối đa 8 MB nhé." };
  // The browser measures the length; recordings from MediaRecorder often carry none of their own.
  const durationMs = Math.round(Number(duration));
  if (!Number.isFinite(durationMs) || durationMs < 500) return { error: "Bản ghi ngắn quá. Bạn thu lại nhé." };
  if (durationMs > maxVoiceSeconds * 1000 + 2000) return { error: `Bản ghi tối đa ${maxVoiceSeconds / 60} phút nhé.` };
  const bytes = Buffer.from(await file.arrayBuffer());
  const mime = sniff(bytes);
  if (!mime) return { error: "Chưa đọc được bản ghi. Bạn thu lại nhé." };
  return { bytes, mime, durationMs: Math.min(durationMs, maxVoiceSeconds * 1000) };
}

/** Uploads a new letter's recording and returns its path, or null with nothing left behind. */
export async function storeLetterVoice(admin: SupabaseClient, postId: string, voice: ProcessedVoice) {
  const storage = admin.storage.from(letterVoiceBucket);
  const path = `${postId}/${randomUUID()}.${extensions[voice.mime]}`;
  const { error: uploadError } = await storage.upload(path, voice.bytes, { contentType: voice.mime });
  if (uploadError) return null;
  const { error } = await admin.from("slow_dating_post_voices")
    .insert({ post_id: postId, path, mime: voice.mime, duration_ms: voice.durationMs });
  if (!error) return path;
  await storage.remove([path]);
  return null;
}

/** The recordings of the letters this person may hear, by letter id. */
export async function findVoices(supabase: SupabaseClient, ids: string[]) {
  const found = new Map<string, LetterVoiceClip>();
  for (let start = 0; start < ids.length; start += 150) {
    const { data, error } = await supabase.rpc("slow_dating_post_voices", { targets: ids.slice(start, start + 150) });
    // Letters still show without voices if the voice tables are not set up yet.
    if (error || !data) return found;
    for (const { post_id, duration_ms } of data as { post_id: string; duration_ms: number }[]) {
      found.set(post_id, { url: `/api/giong-noi/${post_id}`, durationMs: duration_ms });
    }
  }
  return found;
}
