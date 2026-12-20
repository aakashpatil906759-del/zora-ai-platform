export type WorkSample = {
  id: string;
  title: string;
  competency: string;
  prompt: string;
};

export type WorkSampleBlueprint = {
  slug: string;
  version: number;
  title: string;
  durationMinutes: number;
  instructions: readonly string[];
  tasks: readonly WorkSample[];
  rubric: readonly { id: string; label: string; evidence: string }[];
};

export const fullStackV1: WorkSampleBlueprint = {
  slug: "full-stack-developer",
  version: 1,
  title: "Full Stack Developer",
  durationMinutes: 20,
  instructions: [
    "Work independently and explain your assumptions. Short, precise answers are welcome.",
    "Describe the change you would make, the trade-offs and how you would verify it.",
    "Use only the fictional examples provided. Do not include private company or personal information.",
    "This is a practice session. It does not create a qualification or hiring decision.",
  ],
  tasks: [
    {
      id: "frontend",
      title: "Fix a stale search result",
      competency: "Frontend state",
      prompt: "A React job search sends a request on every keystroke. The user types 'data', then 'design'. The response for 'data' arrives last and replaces the visible results. Explain the cause, propose a concrete component-level fix, and describe a test that reproduces the race. Include what happens when the component unmounts.",
    },
    {
      id: "api",
      title: "Design a reliable application endpoint",
      competency: "Backend and API design",
      prompt: "A POST /applications endpoint creates an application and sends a confirmation. A client retries after a timeout, occasionally creating two applications. Describe the API contract and persistence changes you would use to handle retries, including concurrent requests and a failed confirmation. Explain how the client learns the outcome.",
    },
    {
      id: "database",
      title: "Review a slow activity query",
      competency: "Database reasoning",
      prompt: "An activity feed queries events WHERE candidate_id = ? ORDER BY created_at DESC LIMIT 20. The table has 20 million rows and only a primary key on id. Some events share timestamps. Propose a query and index strategy for stable pagination. Explain how you would check the plan and measure the effect of your change.",
    },
    {
      id: "debugging",
      title: "Diagnose a production regression",
      competency: "Cross-stack debugging",
      prompt: "After a release, the dashboard's median load time is unchanged but its 95th percentile rises from 800 ms to 5 s. Browser traces show a slow dashboard API on some requests; database CPU is normal. Give a prioritized investigation across browser, API and database, identify evidence that would distinguish two plausible causes, and describe a safe rollout or rollback decision.",
    },
  ],
  rubric: [
    { id: "frontend", label: "Frontend state", evidence: "Identifies response ordering, proposes a lifecycle-safe fix and a reproducible test." },
    { id: "api", label: "Backend and API design", evidence: "Explains retry behavior, concurrent creation and confirmation failure with a coherent contract." },
    { id: "database", label: "Database reasoning", evidence: "Provides stable ordering, a suitable index and a way to inspect query performance." },
    { id: "debugging", label: "Cross-stack debugging", evidence: "Prioritizes observable hypotheses and describes a measured release decision." },
  ],
};

export function countCompleted(blueprint: WorkSampleBlueprint, answers: Record<string, string>): number {
  return blueprint.tasks.filter(task => Boolean(answers[task.id]?.trim())).length;
}

export function secondsRemaining(expiresAt: number, now: number): number {
  return Math.max(0, Math.ceil((expiresAt - now) / 1000));
}
