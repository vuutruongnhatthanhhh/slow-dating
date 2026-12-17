import type { Gender, LetterImage } from "./letters";

export type Partner = {
  matchId: string;
  name: string;
  gender: Gender;
  avatarUrl: string | null;
  matchedAt: string;
  lastMessage: { body: string; mine: boolean } | null;
};

export type ChatMessage = {
  id: string;
  body: string;
  mine: boolean;
  createdAt: string;
  /** When it was last sent, edited or recalled. */
  changedAt: string;
  image?: LetterImage;
  editedAt?: string;
  recalled?: boolean;
};

export const messageImageBucket = "slow-dating-message-images";

export const messageMaxLength = 1000;

// Times are shown in Vietnam time on both server and browser so hydration matches.
const clock = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" });
const day = new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "numeric", timeZone: "Asia/Ho_Chi_Minh" });

export function messageTime(iso: string) {
  const date = new Date(iso);
  return day.format(date) === day.format(new Date()) ? clock.format(date) : `${clock.format(date)} · ${day.format(date)}`;
}

const date = new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });

export function calendarDate(iso: string) {
  return date.format(new Date(iso));
}

export function seenMatches(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem("slow-dating.seen-matches") ?? "[]"));
  } catch {
    return new Set();
  }
}

export function markMatchesSeen(ids: string[]) {
  try {
    localStorage.setItem("slow-dating.seen-matches", JSON.stringify([...new Set([...seenMatches(), ...ids])]));
  } catch {}
}
