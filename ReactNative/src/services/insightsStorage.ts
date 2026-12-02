import { listNotes } from "./noteStorage";
import { listWords } from "./dictionaryStorage";
import { CATEGORIES, NoteCategory } from "@/constants/categories";

export type DayActivity = { date: string; words: number };

export type CategoryStat = {
  category: NoteCategory;
  count: number;
  percentage: number;
};

export type Insights = {
  totalWords: number;
  todayWords: number;
  yesterdayWords: number;
  wpm: number | null;
  totalSpeakingMs: number;
  timeSavedMinutes: number;
  totalNotes: number;
  activeDaysCount: number;
  activeWeeksCount: number;
  totalExpansions: number;
  dictionaryWordUses: number;
  currentStreak: number;
  longestStreak: number;
  activity: DayActivity[];
  categoryBreakdown: CategoryStat[];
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

/** Builds Insights entirely from locally stored SQLite data scoped to userId */
export async function computeInsights(activityWindowDays = 70, userId?: string): Promise<Insights> {
  const [notes, dictionaryWords] = await Promise.all([
    userId ? listNotes({ userId }) : Promise.resolve([]),
    listWords(),
  ]);

  let totalWords = 0;
  let totalSpeakingMs = 0;
  let totalExpansions = 0;
  let dictionaryWordUses = 0;

  const lowerDictWords = dictionaryWords.map((w) => w.word.toLowerCase()).filter(Boolean);
  const byDate = new Map<string, number>();
  const catCountMap = new Map<NoteCategory, number>();

  for (const cat of CATEGORIES) {
    catCountMap.set(cat.id, 0);
  }

  for (const note of notes) {
    const words = countWords(note.text);
    totalWords += words;
    totalExpansions += note.expansionsApplied;
    if (note.durationMs > 0) totalSpeakingMs += note.durationMs;

    // Track category distribution
    catCountMap.set(note.category, (catCountMap.get(note.category) ?? 0) + 1);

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
  const todayKey = dateKey(today.getTime());
  const todayWords = byDate.get(todayKey) ?? 0;

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = dateKey(yesterday.getTime());
  const yesterdayWords = byDate.get(yesterdayKey) ?? 0;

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

  const activeDaysCount = activeDates.length;

  const activeWeeksSet = new Set<string>();
  for (const dateStr of activeDates) {
    const d = new Date(`${dateStr}T00:00:00`);
    const dayOfWeek = d.getDay();
    const monday = new Date(d);
    monday.setDate(d.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    activeWeeksSet.add(dateKey(monday.getTime()));
  }
  const activeWeeksCount = activeWeeksSet.size;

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

  // Calculate estimated time saved compared to standard typing (~40 WPM)
  const typingMinutesNeeded = totalWords / 40;
  const speakingMinutesTaken = totalSpeakingMs > 0 ? totalSpeakingMs / 60000 : totalWords / (wpm || 150);
  const timeSavedMinutes = Math.max(0, Math.round(typingMinutesNeeded - speakingMinutesTaken));

  // Category breakdown
  const totalNotes = notes.length;
  const categoryBreakdown: CategoryStat[] = CATEGORIES.map((cat) => {
    const count = catCountMap.get(cat.id) ?? 0;
    const percentage = totalNotes > 0 ? Math.round((count / totalNotes) * 100) : 0;
    return {
      category: cat.id,
      count,
      percentage,
    };
  }).sort((a, b) => b.count - a.count);

  return {
    totalWords,
    todayWords,
    yesterdayWords,
    wpm,
    totalSpeakingMs,
    timeSavedMinutes,
    totalNotes,
    activeDaysCount,
    activeWeeksCount,
    totalExpansions,
    dictionaryWordUses,
    currentStreak,
    longestStreak,
    activity,
    categoryBreakdown,
  };
}
