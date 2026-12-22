import { describeResumeProviderError } from "./ai-resume-review-provider.ts";
import { missingSchemaObject } from "./database-schema-errors.ts";

export const questionKinds = ["technical", "behavioural", "problem_solving"] as const;
export type QuestionKind = typeof questionKinds[number];
export type InterviewSettings = { version: 2; length: number; difficulty: "standard" | "advanced"; focus: QuestionKind[] };
export type EvidenceObservation = { answer_number: number; observation: string };
export type InterviewReport = {
  summary: string; strengths: string[]; improvement_areas: string[]; next_steps: string[];
  evidence?: EvidenceObservation[]; unanswered_areas?: string[];
};
export type InterviewTurn = {
  question: string; competency: string; session_complete: boolean; feedback_summary: string;
  strengths: string[]; improvement_areas: string[]; next_steps: string[];
  evidence: EvidenceObservation[]; unanswered_areas: string[];
};

export const defaultInterviewSettings: InterviewSettings = {
  version: 2, length: 6, difficulty: "standard", focus: [...questionKinds],
};

export function missingInterviewSettingsColumn(error: { code?: string; message?: string } | null | undefined): boolean {
  return missingSchemaObject(error, "interview_settings");
}

export function parseInterviewSettings(value: unknown): InterviewSettings | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (v.version !== 2 || ![3, 4, 5, 6].includes(Number(v.length)) || typeof v.length !== "number" ||
    (v.difficulty !== "standard" && v.difficulty !== "advanced") || !Array.isArray(v.focus) ||
    !v.focus.length || v.focus.length > 3 || new Set(v.focus).size !== v.focus.length ||
    !v.focus.every(x => typeof x === "string" && (questionKinds as readonly string[]).includes(x))) return null;
  return { version: 2, length: v.length, difficulty: v.difficulty, focus: [...v.focus] as QuestionKind[] };
}

export function questionKindAt(settings: InterviewSettings, answerCount: number): QuestionKind {
  return settings.focus[answerCount % settings.focus.length];
}

export function settingsFromTranscript(transcript: { interview_config?: unknown }[]): InterviewSettings | null {
  return parseInterviewSettings(transcript[0]?.interview_config);
}

export function validEvidence(value: unknown, answerCount: number): value is EvidenceObservation[] {
  return Array.isArray(value) && value.length <= 12 && value.every(item => item && typeof item === "object" &&
    Number.isInteger(item.answer_number) && item.answer_number >= 1 && item.answer_number <= answerCount &&
    typeof item.observation === "string" && item.observation.trim().length > 0 && item.observation.length <= 500);
}

export function parseInterviewTurn(value: unknown, answerCount: number, settings: InterviewSettings): InterviewTurn | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const strings = (x: unknown): x is string[] => Array.isArray(x) && x.length <= 8 &&
    x.every(s => typeof s === "string" && s.length <= 500);
  if (typeof v.question !== "string" || v.question.length > 1500 || typeof v.competency !== "string" || v.competency.length > 120 ||
    typeof v.session_complete !== "boolean" || v.session_complete !== (answerCount >= settings.length) ||
    typeof v.feedback_summary !== "string" || v.feedback_summary.length > 2500 || !strings(v.strengths) ||
    !strings(v.improvement_areas) || !strings(v.next_steps) || !strings(v.unanswered_areas) || !validEvidence(v.evidence, answerCount)) return null;
  if (v.session_complete ? !v.feedback_summary.trim() || !v.evidence.length : !v.question.trim() || !v.competency.trim()) return null;
  return v as InterviewTurn;
}

export function interviewProviderError(status: number, payload: unknown) {
  const diagnostic = describeResumeProviderError(status, payload);
  const outcomes = {
    quota_exceeded: { category: "quota", message: "The AI provider has insufficient credits. Contact the workspace administrator.", status: 503 },
    invalid_api_key: { category: "configuration", message: "The AI provider configuration needs attention. Contact the workspace administrator.", status: 503 },
    model_unavailable: { category: "model", message: "The configured AI model is unavailable. Contact the workspace administrator.", status: 503 },
    rate_limited: { category: "rate_limit", message: "The AI provider is busy. Please try again later.", status: 429 },
    invalid_request: { category: "request", message: "The AI provider could not process this interview request. Contact support if it continues.", status: 502 },
    provider_error: { category: "provider", message: "The AI provider could not complete this turn. Please retry later.", status: 502 },
  };
  return { ...outcomes[diagnostic.category], diagnostic: { status: diagnostic.status, code: diagnostic.code, type: diagnostic.type } };
}
