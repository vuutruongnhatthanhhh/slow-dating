"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { account, requireProfile } from "../lib/account";
import { adminSupabase } from "../lib/supabase/server";
import { avatarBucket, displayName, isGender, isInterest, profileNameMaxLength } from "./profile";

type Result = { error?: string };

export async function saveWizardStep(step: "name" | "gender" | "interest", value: string): Promise<Result> {
  const auth = await account();
  if (!auth) return { error: "Bạn cần đăng nhập lại để tiếp tục." };
  const { supabase, user, row } = auth;
  if (step === "name") {
    const name = displayName(value);
    if (!name) return { error: `Tên cần có từ 1 đến ${profileNameMaxLength} ký tự.` };
    const { error } = await supabase.from("profiles").update({ display_name: name }).eq("id", user.id);
    if (error) return { error: "Chưa lưu được tên. Bạn thử lại nhé." };
  } else if (step === "gender") {
    if (!row.display_name || !isGender(value)) return { error: "Bạn chọn một nhân vật Nam hoặc Nữ nhé." };
    if (row.gender && row.gender !== value) return { error: "Tài khoản đã chọn giới tính. Tải lại trang để tiếp tục." };
    const { data, error } = await supabase.from("profiles").update({ gender: value }).eq("id", user.id).select("gender").single();
    if (error || data?.gender !== value) return { error: "Chưa lưu được nhân vật. Tải lại trang để kiểm tra lựa chọn." };
  } else if (step === "interest") {
    if (!row.gender || !row.display_name || !isInterest(value)) return { error: "Bạn chọn một mục quan tâm nhé." };
    const { error } = await supabase.from("profiles").update({ interest: value }).eq("id", user.id);
    if (error) return { error: "Chưa lưu được lựa chọn. Bạn thử lại nhé." };
  } else {
    return { error: "Yêu cầu không hợp lệ." };
  }
  revalidatePath("/");
  return {};
}

export async function saveSettings(_state: Result, form: FormData): Promise<Result> {
  const { supabase, user } = await requireProfile();
  const name = displayName(form.get("name"));
  const interest = form.get("interest");
  if (!name) return { error: `Tên cần có từ 1 đến ${profileNameMaxLength} ký tự.` };
  if (!isInterest(interest)) return { error: "Bạn chọn một mục quan tâm nhé." };
  const { error } = await supabase.from("profiles").update({ display_name: name, interest }).eq("id", user.id);
  if (error) return { error: "Chưa lưu được hồ sơ. Bạn thử lại nhé." };
  revalidatePath("/game");
  revalidatePath("/trang-ca-nhan");
  redirect("/trang-ca-nhan");
}

export async function uploadAvatar(_state: Result, form: FormData): Promise<Result> {
  const { user } = await requireProfile();
  const admin = adminSupabase();
  if (!admin) return { error: "Tính năng tải ảnh đang chờ cấu hình Supabase Storage." };
  const input = form.get("avatar");
  if (!(input instanceof File) || !input.size || input.size > 8 * 1024 * 1024) {
    return { error: "Bạn chọn ảnh có dung lượng tối đa 8 MB nhé." };
  }

  let webp: Buffer;
  try {
    const image = sharp(Buffer.from(await input.arrayBuffer()), { limitInputPixels: 40_000_000 });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp", "gif", "heif", "avif"].includes(format)) {
      return { error: "Bạn chọn ảnh JPG, PNG, WebP, GIF hoặc AVIF nhé." };
    }
    webp = await image.rotate().resize(512, 512, { fit: "cover" }).webp({ quality: 84 }).toBuffer();
  } catch {
    return { error: "Không đọc được ảnh này. Bạn thử chọn ảnh khác nhé." };
  }

  const storage = admin.storage.from(avatarBucket);
  const path = `${user.id}/${randomUUID()}.webp`;
  const { error: uploadError } = await storage.upload(path, webp, { contentType: "image/webp" });
  if (uploadError) return { error: "Chưa tải được ảnh lên. Bạn thử lại nhé." };

  const { data: oldPath, error } = await admin.rpc("slow_dating_replace_avatar", { owner_id: user.id, new_path: path });
  if (error) {
    const { data } = await admin.from("profiles").select("avatar_path").eq("id", user.id).maybeSingle();
    if (data?.avatar_path !== path) {
      if (data) await storage.remove([path]);
      return { error: "Chưa cập nhật được ảnh đại diện. Bạn thử lại nhé." };
    }
  }
  if (typeof oldPath === "string" && oldPath !== path) await storage.remove([oldPath]);

  revalidatePath("/game");
  revalidatePath("/trang-ca-nhan");
  redirect("/trang-ca-nhan");
}
