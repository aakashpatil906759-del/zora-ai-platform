import { parseInterviewTurn, type InterviewSettings, type InterviewTurn, type QuestionKind } from "./job-interview-v2.ts";

export type InterviewStrategy = "new_topic" | "follow_up";
export type ConversationMessage = {
  role: "assistant" | "user";
  content: string;
  question_kind?: string;
  strategy?: InterviewStrategy;
  interviewer_version?: number;
};
export type QuestionOption = { kind: QuestionKind; strategy: InterviewStrategy };
export type V3Plan = { complete: boolean; options: QuestionOption[] };
export type V3Turn = InterviewTurn & { question_kind: QuestionKind | ""; strategy: InterviewStrategy | "" };

// Existing sessions without an explicit marker continue with the V2 interviewer.
export function interviewerVersion(transcript: ConversationMessage[], starting = false): 2 | 3 {
  return starting || transcript[0]?.interviewer_version === 3 ? 3 : 2;
}

export function planV3Question(settings: InterviewSettings, transcript: ConversationMessage[], answerCount: number): V3Plan {
  if (answerCount >= settings.length) return { complete: true, options: [] };
  const questions = transcript.filter(message => message.role === "assistant");
  const covered = new Set(questions.map(message => message.question_kind));
  const uncovered = settings.focus.filter(kind => !covered.has(kind));
  const previous = questions.at(-1);
  const remaining = settings.length - answerCount;
  // Reserve enough turns for every selected focus area. A follow-up may use a spare turn.
  const topics = uncovered.length ? uncovered : settings.focus;
  const options: QuestionOption[] = topics.map(kind => ({ kind, strategy: "new_topic" }));
  if (previous && previous.strategy !== "follow_up" && remaining > uncovered.length &&
      settings.focus.includes(previous.question_kind as QuestionKind)) {
    options.push({ kind: previous.question_kind as QuestionKind, strategy: "follow_up" });
  }
  return { complete: false, options };
}

export function parseV3Turn(value: unknown, answerCount: number, settings: InterviewSettings, plan: V3Plan): V3Turn | null {
  const turn = parseInterviewTurn(value, answerCount, settings);
  if (!turn || !value || typeof value !== "object") return null;
  const metadata = value as Record<string, unknown>;
  if (plan.complete) {
    if (metadata.question_kind !== "" || metadata.strategy !== "") return null;
    // Every saved answer must be represented, and references must be unique.
    if (new Set(turn.evidence.map(item => item.answer_number)).size !== answerCount || turn.evidence.length !== answerCount) return null;
  } else if (!plan.options.some(option => option.kind === metadata.question_kind && option.strategy === metadata.strategy)) {
    return null;
  }
  return turn as V3Turn;
}

// A response may be lost after the server saves it. Match the exact submitted answer
// at its expected position before treating a refreshed session as acknowledged.
export function hasSavedAnswer(transcript: { role: string; content: string }[], previousCount: number, answer: string): boolean {
  const answers = transcript.filter(message => message.role === "user");
  return answers[previousCount]?.content === answer.trim();
}
