import { hasSavedAnswer } from "./job-interview-v3.ts";

// Provider errors are returned before the interview save is attempted.
export class InterviewGenerationError extends Error {}

// Only generation may retry. Persistence is attempted once after a valid turn exists.
export async function generateAndSaveInterviewTurn<T, S>(generate: () => Promise<T>, save: (turn: T) => Promise<S>) {
  const generated = await generate();
  const saved = await save(generated);
  return { generated, saved };
}

export function interviewRecovery(
  transcript: { role: string; content: string }[], currentCount: number, previousCount: number, answer: string,
): "saved" | "changed" | "unsaved" {
  if (hasSavedAnswer(transcript, previousCount, answer)) return "saved";
  return currentCount !== previousCount ? "changed" : "unsaved";
}
