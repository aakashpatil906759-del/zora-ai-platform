export type RoleWorkSampleTrack = { slug: string; name: string; summary: string; durationMinutes: number; taskCount: number };
export const roleWorkSampleTracks: readonly RoleWorkSampleTrack[] = [
  { slug: "frontend-developer", name: "Frontend Developer", summary: "UI state, accessibility, browser performance and client-side security", durationMinutes: 25, taskCount: 4 },
  { slug: "backend-developer", name: "Backend Developer", summary: "API correctness, authorization, transactions and production reliability", durationMinutes: 25, taskCount: 4 },
  { slug: "data-analyst", name: "Data Analyst", summary: "SQL reasoning, data quality, experiment interpretation and metric design", durationMinutes: 25, taskCount: 4 },
  { slug: "devops-engineer", name: "DevOps Engineer", summary: "Safe deployments, incident response, infrastructure security and observability", durationMinutes: 25, taskCount: 4 },
  { slug: "machine-learning-engineer", name: "Machine Learning Engineer", summary: "Data leakage, reliable model serving, evaluation and safe model deployment", durationMinutes: 25, taskCount: 4 },
  { slug: "qa-engineer", name: "QA Engineer", summary: "Risk-based testing, API integration, flaky test diagnosis and release quality", durationMinutes: 25, taskCount: 4 },
];
