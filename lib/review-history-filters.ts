export type ReviewKind = "assessment" | "company" | "ai_evaluation";
export type ReviewHistoryFilters = { query: string; kind: ReviewKind | ""; from: string; page: number };

export function parseReviewHistoryFilters(input: Record<string, string | string[] | undefined>): ReviewHistoryFilters {
  const one = (key: string) => typeof input[key] === "string" ? input[key] as string : "";
  const kind = one("kind");
  const from = one("from");
  const page = Number(one("page"));
  return {
    query: one("q").trim().slice(0, 100),
    kind: kind === "assessment" || kind === "company" || kind === "ai_evaluation" ? kind : "",
    from: /^\d{4}-\d{2}-\d{2}$/.test(from) && Number.isFinite(Date.parse(from)) && new Date(from).toISOString().slice(0, 10) === from ? from : "",
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, 100) : 1,
  };
}
