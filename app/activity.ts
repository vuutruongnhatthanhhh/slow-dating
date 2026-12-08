import type { Letter } from "./letters";

export type LetterComment = Letter & { mine: boolean };
export type Reaction = { liked: boolean; comments: LetterComment[]; connected: boolean };
export type Reactions = Record<string, Reaction>;
export type ProfileLetter = Letter & {
  published: boolean;
  likes: number;
  connections: number;
  comments: Letter[];
};

export const emptyReaction: Reaction = { liked: false, comments: [], connected: false };

export function isLetterId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
}
