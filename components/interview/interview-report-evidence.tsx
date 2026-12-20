import type { InterviewReport } from "@/lib/job-interview-v2";

export function InterviewReportEvidence({ report }: { report: InterviewReport | null | undefined }) {
  if (!report) return null;
  return <div className="interview-report-evidence">
    {!!report.evidence?.length && <div><h4>Evidence by answer</h4><ul>{report.evidence.map((item, index) =>
      <li key={`${item.answer_number}-${index}`}><strong>Answer {item.answer_number}</strong> · {item.observation}</li>)}</ul></div>}
    {!!report.unanswered_areas?.length && <div><h4>Areas not demonstrated</h4><ul>{report.unanswered_areas.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
  </div>;
}
