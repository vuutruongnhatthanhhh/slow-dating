export type Reaction = {
  liked: boolean;
  comments: string[];
  connected: boolean;
};

type Reactions = Record<string, Reaction>;

export const emptyReaction: Reaction = { liked: false, comments: [], connected: false };

const sentKey = "slow-dating.sent-letters";
const reactionsKey = "slow-dating.reactions";
const memory = new Map<string, unknown>();

function readValue(key: string): unknown {
  if (memory.has(key)) return memory.get(key);
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function writeValue(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
}

function textEntries(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

export function readSentLetters(): string[] {
  return textEntries(readValue(sentKey));
}

export function saveSentLetter(body: string): number {
  const letters = [...readSentLetters(), body];
  writeValue(sentKey, letters);
  return letters.length;
}

export function readReactions(): Reactions {
  const saved = readValue(reactionsKey);
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
  const entries: [string, Reaction][] = [];
  for (const [id, value] of Object.entries(saved)) {
    if (!value || typeof value !== "object") continue;
    entries.push([id, {
      liked: value.liked === true,
      comments: textEntries(value.comments),
      connected: value.connected === true,
    }]);
  }
  return Object.fromEntries(entries);
}

export function updateReaction(id: string, update: (old: Reaction) => Reaction): Reaction {
  const all = readReactions();
  const next = update(all[id] ?? emptyReaction);
  if (next.liked || next.connected || next.comments.length) all[id] = next;
  else delete all[id];
  writeValue(reactionsKey, all);
  return next;
}
