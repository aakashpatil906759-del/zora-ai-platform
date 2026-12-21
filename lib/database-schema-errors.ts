// PostgREST can report missing objects before PostgreSQL sees a query.
export function missingSchemaObject(error: unknown, name: string): boolean {
  if (!error || typeof error !== "object") return false;
  const detail = error as { code?: unknown; message?: unknown };
  return typeof detail.code === "string" &&
    ["42P01", "42703", "PGRST204", "PGRST205"].includes(detail.code) &&
    typeof detail.message === "string" && detail.message.includes(name);
}
