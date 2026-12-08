import { genders, type Gender } from "./letters";

export type Interest = Gender | "both";
export type Profile = { name: string; gender: Gender; interest: Interest; avatarUrl: string | null };
export const interests: Interest[] = [...genders, "both"];
export const avatarBucket = "slow-dating-avatars";
export const profileNameMaxLength = 24;

export function isGender(value: unknown): value is Gender {
  return genders.some((gender) => gender === value);
}

export function isInterest(value: unknown): value is Interest {
  return value === "both" || isGender(value);
}

export function displayName(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && [...trimmed].length <= profileNameMaxLength ? trimmed : null;
}

export function enterFullscreen() {
  if (!document.fullscreenElement && document.fullscreenEnabled) {
    void document.documentElement.requestFullscreen().catch(() => {});
  }
}
