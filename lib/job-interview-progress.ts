export function matchesExpectedAnswerCount(expected: unknown, current: number): boolean {
  return Number.isInteger(expected) && expected === current;
}

export function isInterviewProgressConflict(message: string): boolean {
  return message === "INTERVIEW_PROGRESS_CONFLICT" || message === "Interview is no longer active";
}
