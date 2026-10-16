import { DEFAULT_CATEGORY, NoteCategory } from "@/constants/categories";

type CategoryRule = {
  readonly category: NoteCategory;
  readonly patterns: readonly RegExp[];
  readonly weight: number;
};

const CATEGORY_RULES: readonly CategoryRule[] = [
  {
    category: "Tasks",
    weight: 2,
    patterns: [
      /\b(todo|to-do|task|tasks)\b/i,
      /\b(remember to|need to|have to|must)\b/i,
      /\b(buy|purchase|pick up|order)\b/i,
      /\b(call|phone|ring|schedule|appointment)\b/i,
      /\b(deadline|due date|urgent|priority|action item)\b/i,
      /\b(finish|complete|done with|send|submit)\b/i,
      /\b(remind me|reminder|follow up|checklist)\b/i,
    ],
  },
  {
    category: "Ideas",
    weight: 2,
    patterns: [
      /\b(idea|ideas|concept|concepts)\b/i,
      /\b(brainstorm|what if|innovate|innovation)\b/i,
      /\b(feature|feature idea|prototype|vision)\b/i,
      /\b(startup|hypothesis|thought of|imagine)\b/i,
      /\b(opportunity|angle|new approach|experiment)\b/i,
    ],
  },
  {
    category: "Work",
    weight: 1.5,
    patterns: [
      /\b(meeting|client|clients|customer|customers)\b/i,
      /\b(project|projects|deploy|deployment|sprint)\b/i,
      /\b(budget|revenue|quarter|q[1-4]|roi|kpi)\b/i,
      /\b(report|presentation|deck|contract|agreement)\b/i,
      /\b(team|sync|standup|roadmap|stakeholder)\b/i,
      /\b(manager|colleague|coworker|office)\b/i,
    ],
  },
  {
    category: "Personal",
    weight: 1.5,
    patterns: [
      /\b(family|mom|dad|sister|brother|kids|child)\b/i,
      /\b(home|house|apartment|rent|cleaning)\b/i,
      /\b(gym|workout|exercise|fitness|run|jog)\b/i,
      /\b(doctor|dentist|health|medicine|pharmacy|diet)\b/i,
      /\b(dinner|lunch|breakfast|cooking|groceries|recipe)\b/i,
      /\b(journal|feeling|gratitude|habit|meditation)\b/i,
      /\b(weekend|vacation|holiday|movie|trip|relax)\b/i,
    ],
  },
];

/**
 * Deterministically classifies spoken or typed text into the most probable NoteCategory.
 * Analyzes intent markers, weighted phrase patterns, and word frequencies.
 * @param text The transcribed or entered note text.
 * @returns The classified NoteCategory, defaulting to 'General' if no strong pattern emerges.
 */
export function categorizeText(text: string): NoteCategory {
  if (!text || text.trim().length === 0) {
    return DEFAULT_CATEGORY;
  }

  const scores: Record<NoteCategory, number> = {
    General: 0,
    Ideas: 0,
    Work: 0,
    Tasks: 0,
    Personal: 0,
  };

  for (const rule of CATEGORY_RULES) {
    for (const pattern of rule.patterns) {
      const matches = text.match(pattern);
      if (matches) {
        scores[rule.category] += matches.length * rule.weight;
      }
    }
  }

  let topCategory: NoteCategory = DEFAULT_CATEGORY;
  let highestScore = 0;

  for (const category of ["Tasks", "Ideas", "Work", "Personal"] as const) {
    if (scores[category] > highestScore) {
      highestScore = scores[category];
      topCategory = category;
    }
  }

  return highestScore > 0 ? topCategory : DEFAULT_CATEGORY;
}
