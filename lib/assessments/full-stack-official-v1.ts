export type FullStackOfficialTask = {
  id: "ui-state" | "api-reliability" | "data-consistency" | "incident-response";
  title: string;
  competency: string;
  prompt: string;
  minimumCharacters: number;
};

export const fullStackOfficialV1 = {
  slug: "full-stack",
  version: 1,
  title: "Full Stack Developer — Technical Work Sample",
  durationMinutes: 25,
  instructions: [
    "Complete this work sample independently. Do not use another person or an AI assistant to write your answers.",
    "Use the fictional systems in the prompts. Do not include private company, customer or personal information.",
    "For each scenario, explain the design, important trade-offs and how you would verify the result.",
    "All four responses are required. A human reviewer will assess the evidence; there is no automatic pass score.",
    "Your answers are submitted to Zora for human review and shared only with authorised platform reviewers.",
  ],
  tasks: [
    {
      id: "ui-state",
      title: "Prevent stale inventory updates",
      competency: "Frontend state and asynchronous behavior",
      minimumCharacters: 40,
      prompt: "A product page lets a buyer select a delivery postcode. Each selection requests an availability estimate. A buyer selects postcode A, quickly changes to postcode B, and the slower response for A arrives last. The page now shows A's estimate beside B. Explain a component-level design that prevents stale state, handles unmount/navigation, and keeps loading and error states understandable. Name the tests you would add.",
    },
    {
      id: "api-reliability",
      title: "Make webhook processing safe to retry",
      competency: "Backend reliability and API design",
      minimumCharacters: 40,
      prompt: "A payment provider may deliver the same payment.succeeded webhook multiple times and may retry after your server times out. Today Zora-like systems sometimes send duplicate receipts or apply the payment twice. Design the endpoint, persistence constraints and transaction boundaries. Explain how you handle concurrent duplicate deliveries, side effects and a failure after the database commit.",
    },
    {
      id: "data-consistency",
      title: "Safely evolve a large production table",
      competency: "Database design and migration safety",
      minimumCharacters: 40,
      prompt: "A production table stores 40 million customer records. You must split one address field into structured address columns while the application continues serving traffic and older application instances may run during deployment. Propose a safe rollout and backfill sequence, how writes remain consistent during the transition, what indexes you would add, and how you would verify and roll back the change.",
    },
    {
      id: "incident-response",
      title: "Investigate a checkout regression",
      competency: "Production debugging and operational judgment",
      minimumCharacters: 40,
      prompt: "After a release, checkout failures rise from 0.3% to 4%. Median API latency is stable, but p99 latency increases. Database CPU and error rates look normal, while one external tax service has intermittent timeouts. Give a prioritised investigation, the metrics and traces you would inspect, the mitigations you would consider, and the evidence that would make you roll back or keep the release.",
    },
  ] satisfies readonly FullStackOfficialTask[],
  reviewerRubric: [
    { id: "ui-state", guidance: "Look for cancellation or request versioning, stale-response protection, lifecycle-safe cleanup, explicit loading/error behavior, and a reproducible race-condition test." },
    { id: "api-reliability", guidance: "Look for event identity and idempotency, a unique database constraint, transactional state change, safe handling of concurrent retries, and an outbox or equivalent for side effects." },
    { id: "data-consistency", guidance: "Look for an expand-and-contract rollout, backward-compatible reads/writes, bounded backfill batches, consistency checks, suitable indexes, monitoring and a credible rollback path." },
    { id: "incident-response", guidance: "Look for evidence-led isolation, tracing across dependencies, timeouts/retry budgets/circuit breaking or graceful degradation, careful mitigation, and explicit rollback criteria." },
  ] as const,
} as const;
