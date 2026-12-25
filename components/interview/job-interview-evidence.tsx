export type InterviewMessage = { role: string; content: string; question_kind?: string; strategy?: string; interviewer_version?: number };

export function questionText(content: string) {
  return content.split("\n\nCompetency: ")[0];
}

export function JobInterviewEvidence({ transcript }: { transcript: InterviewMessage[] }) {
  if (!transcript.length) return <p className="muted">No saved answers yet.</p>;
  const exchanges: { question: string; competency: string; answer: string }[] = [];
  for (const message of transcript) {
    if (message.role === "assistant") {
      const [question, competency = ""] = message.content.split("\n\nCompetency: ");
      exchanges.push({ question, competency, answer: "" });
    } else if (message.role === "user" && exchanges.length) {
      exchanges[exchanges.length - 1].answer = message.content;
    }
  }
  return <div className="evidence-list">{exchanges.map((exchange, index) =>
    <article className="evidence-item" key={index}>
      <div className="evidence-meta"><span>Question {index + 1}</span>{exchange.competency && <span className="pill pill-blue">{exchange.competency}</span>}</div>
      <h4>{exchange.question}</h4>
      <div className="evidence-answer"><span className="field-caption">Candidate answer</span><p>{exchange.answer || "Awaiting an answer."}</p></div>
    </article>
  )}</div>;
}
