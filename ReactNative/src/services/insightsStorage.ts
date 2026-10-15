import { listNotes } from "./noteStorage";
import { listWords } from "./dictionaryStorage";

export type DayActivity = { date: string; words: number };

export type Insights = {
  totalWords: number;
  wpm: number | null;
  totalExpansions: number;
  dictionaryWordUses: number;
  currentStreak: number;
  longestStreak: number;
  activity: DayActivity[];
};

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function dateKey(timestamp: number): string {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Builds Insights entirely from locally stored data; nothing here is fabricated or estimated. */
export async function computeInsights(activityWindowDays = 70): Promise<Insights> {
  const [notes, dictionaryWords] = await Promise.all([listNotes(), listWords()]);

  let totalWords = 0;
  let totalSpeakingMs = 0;
  let totalExpansions = 0;
  let dictionaryWordUses = 0;

  const lowerDictWords = dictionaryWords.map((w) => w.word.toLowerCase()).filter(Boolean);
  const byDate = new Map<string, number>();

  for (const note of notes) {
    const words = countWords(note.text);
    totalWords += words;
    totalExpansions += note.expansionsApplied;
    if (note.durationMs > 0) totalSpeakingMs += note.durationMs;

    const lowerText = note.text.toLowerCase();
    for (const word of lowerDictWords) {
      const pattern = new RegExp(`\\b${escapeRegExp(word)}\\b`, "g");
      const matches = lowerText.match(pattern);
      if (matches) dictionaryWordUses += matches.length;
    }

    const key = dateKey(note.createdAt);
    byDate.set(key, (byDate.get(key) ?? 0) + words);
  }

  const wpm = totalSpeakingMs > 0 ? Math.round(totalWords / (totalSpeakingMs / 60000)) : null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const activity: DayActivity[] = [];
  for (let i = activityWindowDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = dateKey(d.getTime());
    activity.push({ date: key, words: byDate.get(key) ?? 0 });
  }

  const activeDates = [...byDate.entries()]
    .filter(([, words]) => words > 0)
    .map(([key]) => key)
    .sort();

  let longestStreak = 0;
  let run = 0;
  let prevDate: Date | null = null;
  for (const key of activeDates) {
    const d = new Date(`${key}T00:00:00`);
    run = prevDate && Math.round((d.getTime() - prevDate.getTime()) / 86400000) === 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    prevDate = d;
  }

  const activeDateSet = new Set(activeDates);
  let currentStreak = 0;
  const cursor = new Date(today);
  if (!activeDateSet.has(dateKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDateSet.has(dateKey(cursor.getTime()))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    totalWords,
    wpm,
    totalExpansions,
    dictionaryWordUses,
    currentStreak,
    longestStreak,
    activity,
  };
}
