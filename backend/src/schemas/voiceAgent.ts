import { z } from "zod";

export const SessionModeSchema = z.enum([
  "quick_clean",
  "action",
  "meeting",
  "learning",
]);

export type SessionMode = z.infer<typeof SessionModeSchema>;

export const VoiceCategorySchema = z.enum([
  "General",
  "Ideas",
  "Work",
  "Tasks",
  "Personal",
]);

export type VoiceCategory = z.infer<typeof VoiceCategorySchema>;

export const TransformRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Text field is required for transformation")
    .max(20000, "Text exceeds maximum length of 20,000 characters"),
  mode: SessionModeSchema.default("quick_clean"),
  language: z.string().max(10).optional(),
});

export const VocabularyPromptSchema = z
  .string()
  .max(500, "Vocabulary prompt must be 500 characters or fewer")
  .optional();

export const VoiceAgentOutputSchema = z.object({
  cleanedText: z.string().describe("Text with filler words removed and grammar polished"),
  summary: z.string().describe("1-sentence executive headline of the speech"),
  mode: SessionModeSchema,
  category: VoiceCategorySchema,
  actionItems: z.array(z.string()).max(12).default([]).describe("Extracted checkable task items (up to 12)"),
  keyPoints: z.array(z.string()).max(12).default([]).describe("Key takeaways or bullet points (up to 12)"),
  wordsSpoken: z.number().int().nonnegative(),
  rawText: z.string().describe("Original verbatim transcription from Whisper"),
});

export type VoiceAgentOutput = z.infer<typeof VoiceAgentOutputSchema>;
