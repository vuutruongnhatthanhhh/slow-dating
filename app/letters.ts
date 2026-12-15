export const genders = ["male", "female"] as const;
export type Gender = (typeof genders)[number];

export const characters = {
  female: { label: "Nữ", boat: "/art/boat-female.webp", portrait: "/art/portrait-female.webp" },
  male: { label: "Nam", boat: "/art/boat-male.webp", portrait: "/art/portrait-male.webp" },
} satisfies Record<Gender, { label: string; boat: string; portrait: string }>;

export type LetterImage = { id: string; url: string; width: number; height: number };
export type Letter = { id: string; body: string; images?: LetterImage[] };

export const maxLetterImages = 5;
export const letterImageBucket = "slow-dating-letter-images";
