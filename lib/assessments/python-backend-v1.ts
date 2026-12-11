export type AssessmentQuestion = {
  id: string;
  competency: string;
  prompt: string;
  options: string[];
  points: number;
  sortOrder: number;
};

export type PythonBackendAssessment = {
  slug: string;
  title: string;
  version: number;
  durationMinutes: number;
  questionCount: number;
  instructions: string[];
  questions: AssessmentQuestion[];
};

export type AssessmentAttempt = {
  id: string;
  startedAt: string;
  expiresAt: string;
  status: "in_progress" | "pending_review" | "reviewed" | "expired";
};

export type AssessmentFeedbackItem = {
  questionId: string;
  competency: string;
  selectedOption: string | null;
  correctOption: string;
  isCorrect: boolean;
  explanation: string;
  pointsEarned: number;
  pointsAvailable: number;
};

export type AssessmentSubmissionResult = {
  attemptId: string;
  status: "pending_review" | "reviewed";
  score: number;
  maxScore: number;
  feedback: AssessmentFeedbackItem[];
  message?: string;
};

export function getRemainingSeconds(expiresAt: string, now = Date.now()): number {
  const expiry = new Date(expiresAt).getTime();
  return Number.isFinite(expiry) ? Math.max(0, Math.floor((expiry - now) / 1000)) : 0;
}
