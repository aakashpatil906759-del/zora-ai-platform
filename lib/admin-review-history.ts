import { Client } from "pg";
import type { ReviewHistoryFilters, ReviewKind } from "./review-history-filters";

export type ReviewHistoryRow = {
  id: string; kind: ReviewKind; subject_id: string; subject_name: string | null;
  reviewer_id: string; reviewer_name: string | null; decision: string; notes: string; created_at: string;
};

export async function loadReviewHistory(filters: ReviewHistoryFilters): Promise<{ rows: ReviewHistoryRow[]; hasNext: boolean }> {
  if (!process.env.ZORA_DATABASE_URL) throw new Error("DATABASE_NOT_CONFIGURED");
  const client = new Client({ connectionString: process.env.ZORA_DATABASE_URL, connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    await client.query("begin read only");
    const result = await client.query<ReviewHistoryRow>(`with reviews as (
      select id, 'assessment'::text as kind, candidate_id as subject_id, reviewer_id, decision, notes, created_at
        from public.assessment_review_audit
      union all
      select id, 'company', employer_id, reviewer_id, decision, notes, created_at from public.company_verification_audit
      union all
      select id, 'ai_evaluation', candidate_id, reviewer_id, reviewer_decision, reviewer_notes, reviewed_at
        from public.ai_expert_assessment_attempts where reviewed_at is not null and reviewer_id is not null
    ) select r.id::text,r.kind,r.subject_id::text,s.full_name as subject_name,r.reviewer_id::text,
        p.full_name as reviewer_name,r.decision,r.notes,r.created_at::text
      from reviews r left join public.profiles s on s.id=r.subject_id left join public.profiles p on p.id=r.reviewer_id
      where ($1='' or r.kind=$1) and ($2='' or r.created_at >= nullif($2,'')::date)
        and ($3='' or concat_ws(' ',s.full_name,p.full_name,r.subject_id::text,r.reviewer_id::text,r.decision,r.notes) ilike '%' || $3 || '%')
      order by r.created_at desc,r.id desc limit 51 offset $4`, [filters.kind, filters.from, filters.query, (filters.page - 1) * 50]);
    await client.query("commit");
    return { rows: result.rows.slice(0, 50), hasNext: result.rows.length > 50 && filters.page < 100 };
  } finally { await client.end().catch(() => {}); }
}
