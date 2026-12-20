type ApplicantSearchFields = { candidateName: string; headline: string | null; city: string | null; skills: string[]; status: string };

export function filterApplicants<T extends ApplicantSearchFields>(items: T[], query: string, status: string): T[] {
  const term = query.trim().toLocaleLowerCase("en-IN");
  return items.filter(item => (!status || item.status === status) && (!term ||
    [item.candidateName, item.headline, item.city, ...(item.skills ?? [])].some(value => value?.toLocaleLowerCase("en-IN").includes(term))));
}
