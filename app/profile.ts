import { genders, type Gender } from "./letters";

export type Interest = Gender | "both";
export type Profile = { name: string; gender: Gender; interest: Interest };
type Draft = { name: string; gender?: Gender };

const profileKey = "slow-dating.profile";
const draftKey = "slow-dating.draft";
let currentProfile: Profile | null = null;
let currentDraft: Draft | null = null;

function isGender(value: unknown): value is Gender {
  return genders.some((gender) => value === gender);
}

export function readProfile(): Profile | null {
  if (currentProfile) return currentProfile;
  try {
    const saved = JSON.parse(localStorage.getItem(profileKey) ?? "null");
    if (typeof saved?.name !== "string" || !saved.name.trim() || !isGender(saved.gender)) return null;
    const name = saved.name.trim().slice(0, 24);
    const interest = saved.interest;
    if (isGender(interest) || interest === "both") return { name, gender: saved.gender, interest };

    // Preserve earlier profiles that already include an available interest.
    if (Array.isArray(saved.interests)) {
      const matching = genders.filter((gender) => saved.interests.includes(gender));
      if (matching.length) return { name, gender: saved.gender, interest: matching.length === 2 ? "both" : matching[0] };
    }
  } catch {}
  return null;
}

export function saveProfile(profile: Profile) {
  currentProfile = profile;
  currentDraft = profile;
  try {
    localStorage.setItem(profileKey, JSON.stringify(profile));
    sessionStorage.removeItem(draftKey);
  } catch {}
}

export function readDraft(): Draft {
  if (currentDraft) return currentDraft;
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
    if (typeof draft?.name === "string" && draft.name.trim()) {
      return { name: draft.name.trim().slice(0, 24), gender: isGender(draft.gender) ? draft.gender : undefined };
    }
  } catch {}
  const profile = readProfile();
  if (profile) return { name: profile.name, gender: profile.gender };
  try {
    // Profiles with a removed gender can keep their earlier name.
    const saved = JSON.parse(localStorage.getItem(profileKey) ?? "null");
    if (typeof saved?.name === "string") return { name: saved.name.trim().slice(0, 24) };
  } catch {}
  return { name: "" };
}

export function saveDraft(draft: Draft) {
  currentDraft = draft;
  try {
    sessionStorage.setItem(draftKey, JSON.stringify(draft));
  } catch {}
}

export function enterFullscreen() {
  if (!document.fullscreenElement && document.fullscreenEnabled) {
    void document.documentElement.requestFullscreen().catch(() => {});
  }
}
