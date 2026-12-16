import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { letterImageBucket, maxLetterImages, type Letter, type LetterImage } from "../app/letters";
import { findVoices } from "./letter-voice";

const maxUploadBytes = 12 * 1024 * 1024;
const formats = ["jpeg", "png", "webp", "gif", "avif", "heif", "tiff"];

export type ProcessedImage = { webp: Buffer; width: number; height: number };

/** Validates the photos and converts each to WebP no larger than 1600 px on its long side. */
export async function processLetterImages(files: File[]): Promise<{ images: ProcessedImage[] } | { error: string }> {
  if (files.length > maxLetterImages) return { error: `Mỗi tâm sự có tối đa ${maxLetterImages} ảnh.` };
  if (files.some(({ size }) => size > maxUploadBytes)) return { error: "Mỗi ảnh tối đa 12 MB nhé." };
  try {
    const images = await Promise.all(files.map(async (file) => {
      const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 });
      const { format } = await image.metadata();
      if (!format || !formats.includes(format)) throw new Error("format");
      const { data, info } = await image.rotate()
        .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true });
      return { webp: data, width: info.width, height: info.height };
    }));
    return { images };
  } catch {
    return { error: "Có ảnh chưa đọc được. Bạn chọn ảnh JPG, PNG hoặc WebP khác nhé." };
  }
}

/** Uploads the photos of a new letter. Everything uploaded is removed again if any step fails. */
export async function storeLetterImages(admin: SupabaseClient, postId: string, images: ProcessedImage[]) {
  const storage = admin.storage.from(letterImageBucket);
  const rows = images.map(({ width, height }, position) => ({
    post_id: postId, position, width, height, path: `${postId}/${randomUUID()}.webp`,
  }));
  const uploads = await Promise.all(rows.map(({ path }, index) =>
    storage.upload(path, images[index].webp, { contentType: "image/webp" })));
  const uploaded = rows.filter((_, index) => !uploads[index].error).map(({ path }) => path);
  if (uploaded.length === rows.length) {
    const { error } = await admin.from("slow_dating_post_images").insert(rows);
    if (!error) return true;
  }
  if (uploaded.length) await storage.remove(uploaded);
  return false;
}

/** Adds the photos and the voice recording each letter has, for the letters this person may see. */
export async function withMedia<T extends Letter>(supabase: SupabaseClient, letters: T[]): Promise<T[]> {
  const ids = [...new Set(letters.map(({ id }) => id))];
  if (!ids.length) return letters;
  const [images, voices] = await Promise.all([findImages(supabase, ids), findVoices(supabase, ids)]);
  return letters.map((letter) => {
    const extra: Partial<Letter> = {};
    if (images.has(letter.id)) extra.images = images.get(letter.id);
    if (voices.has(letter.id)) extra.voice = voices.get(letter.id);
    return Object.keys(extra).length ? { ...letter, ...extra } : letter;
  });
}

async function findImages(supabase: SupabaseClient, ids: string[]) {
  const found = new Map<string, LetterImage[]>();
  // Small batches keep each answer well below the API's row limit.
  for (let start = 0; start < ids.length; start += 150) {
    const { data, error } = await supabase.rpc("slow_dating_post_images", { targets: ids.slice(start, start + 150) });
    // Letters still show without photos if the photo tables are not set up yet.
    if (error || !data) return new Map<string, LetterImage[]>();
    for (const { id, post_id, width, height } of data as { id: string; post_id: string; width: number; height: number }[]) {
      const list = found.get(post_id) ?? [];
      list.push({ id, url: `/api/anh-thu/${id}`, width, height });
      found.set(post_id, list);
    }
  }
  return found;
}
