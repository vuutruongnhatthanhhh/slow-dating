// Phones take large photos. Scaling them down before upload keeps sending quick;
// the server still converts every photo to WebP.
export async function shrinkImage(file: File, longest = 2048): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", .88));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    // The browser cannot read this format, so the server gets the original.
    return file;
  }
}
