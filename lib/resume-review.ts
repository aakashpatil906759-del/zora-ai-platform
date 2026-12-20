export const resumeSections = ["Summary", "Experience", "Skills", "Education", "Formatting"] as const;
export type ResumeSection = typeof resumeSections[number];
export type ResumeSuggestion = { section: ResumeSection; before: string; after: string; reason: string };
export type ResumeDecision = { status: "pending" | "accepted" | "skipped"; after: string };

// Apply only nonoverlapping edits anchored to the exact original text.
export function applyResumeSuggestions(source: string, suggestions: ResumeSuggestion[], decisions: ResumeDecision[]) {
  const edits: { start: number; end: number; replacement: string; index: number }[] = [];
  suggestions.forEach((suggestion, index) => {
    if (decisions[index]?.status !== "accepted") return;
    const start = source.indexOf(suggestion.before);
    if (start < 0 || source.indexOf(suggestion.before, start + 1) !== -1) return;
    const end = start + suggestion.before.length;
    if (edits.some(edit => start < edit.end && end > edit.start)) return;
    edits.push({ start, end, replacement: decisions[index].after, index });
  });
  let result = source;
  for (const edit of edits.sort((a,b) => b.start - a.start)) {
    result = result.slice(0, edit.start) + edit.replacement + result.slice(edit.end);
  }
  return { text: result, applied: edits.map(edit => edit.index) };
}
