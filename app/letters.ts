export const genders = ["male", "female"] as const;
export type Gender = (typeof genders)[number];

export const characters = {
  female: { label: "Nữ", boat: "/art/boat-female.webp", portrait: "/art/portrait-female.webp" },
  male: { label: "Nam", boat: "/art/boat-male.webp", portrait: "/art/portrait-male.webp" },
} satisfies Record<Gender, { label: string; boat: string; portrait: string }>;

export type LetterImage = { id: string; url: string; width: number; height: number };
export type LetterVoiceClip = { url: string; durationMs: number };
export type Letter = { id: string; body: string; images?: LetterImage[]; voice?: LetterVoiceClip };

export const maxLetterImages = 5;
export const letterImageBucket = "slow-dating-letter-images";
export const maxVoiceSeconds = 60;
export const letterVoiceBucket = "slow-dating-letter-voices";

/** One line for a letter in a list; a letter may be only a voice recording. */
export function letterPreview(body: string) {
  return body.replace(/\s+/g, " ").trim() || "Tâm sự bằng giọng nói";
}

export function voiceTime(ms: number) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
