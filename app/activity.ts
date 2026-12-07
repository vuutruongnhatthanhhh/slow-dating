export type Reaction = { liked: boolean; comments: string[]; connected: boolean };
export type Reactions = Record<string, Reaction>;

export const emptyReaction: Reaction = { liked: false, comments: [], connected: false };
