export function explainTalentMatch(job: { role_family: string; location: string; requirements: string[] },
  candidate: { city: string | null; skills: string[] }): string[] {
  const normalize = (value: string) => value.trim().toLocaleLowerCase("en-IN");
  const skills = new Set((candidate.skills ?? []).map(normalize));
  const overlap = (job.requirements ?? []).filter(value => normalize(value) && skills.has(normalize(value)));
  return [
    `Human-reviewed qualification for ${job.role_family}`,
    ...overlap.map(value => `Profile lists required skill: ${value}`),
    ...(candidate.city && normalize(candidate.city) === normalize(job.location) ? ["Profile city matches the job location"] : []),
  ];
}
