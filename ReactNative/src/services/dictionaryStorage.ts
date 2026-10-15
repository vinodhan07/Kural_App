import { getDb } from "./db";

export type DictionaryWord = {
  id: number;
  word: string;
  createdAt: number;
};

export async function addWord(word: string): Promise<DictionaryWord> {
  const trimmed = word.trim();
  const db = await getDb();
  const createdAt = Date.now();
  const result = await db.runAsync(
    "INSERT OR IGNORE INTO dictionary_words (word, created_at) VALUES (?, ?)",
    trimmed,
    createdAt
  );
  return { id: result.lastInsertRowId, word: trimmed, createdAt };
}

export async function listWords(): Promise<DictionaryWord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: number; word: string; created_at: number }>(
    "SELECT id, word, created_at FROM dictionary_words ORDER BY word COLLATE NOCASE ASC"
  );
  return rows.map((row) => ({ id: row.id, word: row.word, createdAt: row.created_at }));
}

export async function deleteWord(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM dictionary_words WHERE id = ?", id);
}

/** Builds a Whisper "prompt" hint string from saved vocabulary, kept short (Groq limits it to 224 tokens). */
export function buildVocabularyPrompt(words: DictionaryWord[]): string | undefined {
  if (words.length === 0) return undefined;
  return words
    .map((w) => w.word)
    .join(", ")
    .slice(0, 800);
}
