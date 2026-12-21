import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth/guards";
import { loadReviewHistory, type ReviewHistoryRow } from "@/lib/admin-review-history";
import { parseReviewHistoryFilters } from "@/lib/review-history-filters";

const labels = { assessment: "Assessment", company: "Company verification", ai_evaluation: "AI evaluation track" };

export default async function ReviewHistoryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("admin");
  const filters = parseReviewHistoryFilters(await searchParams);
  let rows: ReviewHistoryRow[] = [];
  let hasNext = false;
  let error = "";
  try { const result = await loadReviewHistory(filters); rows = result.rows; hasNext = result.hasNext; }
  catch { error = process.env.ZORA_DATABASE_URL ? "Review history could not be loaded." : "Set ZORA_DATABASE_URL to enable review history."; }
  function pageLink(page: number) {
    const params = new URLSearchParams({ q: filters.query, kind: filters.kind, from: filters.from, page: String(page) });
    return `/admin/review-history?${params}`;
  }
  return <DashboardShell profile={profile} role="admin" title="Review history">
    <div className="breadcrumb-row"><Link className="text-link" href="/admin/dashboard">← Admin overview</Link></div>
    <div className="page-title"><div><span className="eyebrow">ADMIN WORKSPACE</span><h1>Review history</h1>
      <p>Search recorded assessment and company decisions. AI evaluation shows the latest saved review per attempt.</p></div></div>
    <section className="panel"><form className="applicant-filters" method="get">
      <label className="form-field"><span>Search notes, names or IDs</span><input name="q" defaultValue={filters.query} maxLength={100} /></label>
      <label className="form-field"><span>Review type</span><select name="kind" defaultValue={filters.kind}><option value="">All types</option>
        {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="form-field"><span>From date</span><input type="date" name="from" defaultValue={filters.from} /></label>
      <button className="button button-primary" type="submit">Search</button>
      <Link className="button button-secondary" href="/admin/review-history">Clear</Link>
    </form></section>
    {error ? <section className="panel"><p className="assessment-alert" role="alert">{error}</p></section> : !rows.length ?
      <section className="panel empty-state">No review records match these filters.</section> : <div className="assessment-review-list">{rows.map(row =>
      <article className="panel" key={`${row.kind}-${row.id}`}><div className="evidence-meta"><strong>{labels[row.kind]}</strong><span className="pill pill-blue">{row.decision}</span></div>
        <h3>{row.subject_name || row.subject_id}</h3><p className="muted">Reviewer {row.reviewer_name || row.reviewer_id} · {new Date(row.created_at).toLocaleString("en-IN")}</p>
        <p style={{ whiteSpace: "pre-wrap" }}>{row.notes}</p></article>)}</div>}
    <div className="panel-actions">{filters.page > 1 && <Link className="button button-secondary" href={pageLink(filters.page - 1)}>Previous</Link>}
      <span className="muted">Page {filters.page}</span>{hasNext && <Link className="button button-secondary" href={pageLink(filters.page + 1)}>Next</Link>}</div>
  </DashboardShell>;
}
