import { getDb } from "./db";

export type Snippet = {
  id: number;
  trigger: string;
  expansion: string;
  createdAt: number;
};

export async function addSnippet(trigger: string, expansion: string): Promise<Snippet> {
  const cleanTrigger = trigger.trim();
  const cleanExpansion = expansion.trim();
  const db = await getDb();
  const createdAt = Date.now();
  const result = await db.runAsync(
    "INSERT OR REPLACE INTO snippets (trigger, expansion, created_at) VALUES (?, ?, ?)",
    cleanTrigger,
    cleanExpansion,
    createdAt
  );
  return { id: result.lastInsertRowId, trigger: cleanTrigger, expansion: cleanExpansion, createdAt };
}

export async function listSnippets(): Promise<Snippet[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    trigger: string;
    expansion: string;
    created_at: number;
  }>("SELECT id, trigger, expansion, created_at FROM snippets ORDER BY trigger COLLATE NOCASE ASC");
  return rows.map((row) => ({
    id: row.id,
    trigger: row.trigger,
    expansion: row.expansion,
    createdAt: row.created_at,
  }));
}

export async function deleteSnippet(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync("DELETE FROM snippets WHERE id = ?", id);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Replaces whole-word occurrences of snippet triggers in `text`, reporting how many were applied. */
export function expandText(text: string, snippets: Snippet[]): { text: string; count: number } {
  if (snippets.length === 0 || !text) return { text, count: 0 };

  let count = 0;
  const expanded = snippets.reduce((result, snippet) => {
    const pattern = new RegExp(`\\b${escapeRegExp(snippet.trigger)}\\b`, "gi");
    return result.replace(pattern, () => {
      count += 1;
      return snippet.expansion;
    });
  }, text);

  return { text: expanded, count };
}
