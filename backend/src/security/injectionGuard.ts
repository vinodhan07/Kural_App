export interface InjectionCheckResult {
  flagged: boolean;
  matchedPatterns: string[];
}

const INJECTION_PATTERNS: Array<{ name: string; regex: RegExp }> = [
  { name: "ignore_instructions", regex: /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i },
  { name: "system_prompt_exfil", regex: /(reveal|print|show|output)\s+(your\s+)?(system\s+prompt|instructions)/i },
  { name: "role_override", regex: /you\s+are\s+now\s+(a|an|in)\s+(developer|admin|jailbreak|dan)/i },
  { name: "delimiter_escape", regex: /<\/?untrusted_transcript>/i },
];

export function inspectForPromptInjection(text: string): InjectionCheckResult {
  const matchedPatterns: string[] = [];
  for (const { name, regex } of INJECTION_PATTERNS) {
    if (regex.test(text)) {
      matchedPatterns.push(name);
    }
  }
  return {
    flagged: matchedPatterns.length > 0,
    matchedPatterns,
  };
}
