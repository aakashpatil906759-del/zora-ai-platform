import type { NotificationCategory } from "./notification-preferences";

export function notificationCategory(eventType: string): NotificationCategory {
  if (eventType.startsWith("application_")) return "applications";
  if (eventType.startsWith("interview_") || eventType.startsWith("ai_interview_")) return "interviews";
  if (eventType.startsWith("intro_") || eventType.startsWith("candidate_contact_") || eventType.startsWith("contact_")) return "introductions";
  if (eventType.startsWith("assessment_") || eventType.startsWith("qualification_")) return "assessments";
  return "other";
}

export function mayEmailNotification(eventType: string, createdAt: string, metadata: Record<string, unknown>): boolean {
  const prefs = metadata.zora_email_preferences;
  const updated = metadata.zora_email_preferences_updated_at;
  if (!prefs || typeof prefs !== "object" || typeof updated !== "string") return false;
  const eventTime = Date.parse(createdAt), preferenceTime = Date.parse(updated);
  return Number.isFinite(eventTime) && Number.isFinite(preferenceTime) && eventTime >= preferenceTime &&
    (prefs as Record<string, unknown>)[notificationCategory(eventType)] === true;
}

export function retryDelayMs(attempt: number): number {
  return Math.min(60 * 60_000, 30_000 * 2 ** Math.max(0, attempt - 1));
}

export function parseDeliveryOptions(args: string[]): { send: boolean; since: string | null } {
  let send = false, since: string | null = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--send" && !send) { send = true; continue; }
    if (args[i] === "--since" && since === null) {
      const value = args[++i];
      if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) {
        throw new Error("--since requires an ISO timestamp.");
      }
      since = value;
      continue;
    }
    throw new Error("Use only --send and --since <ISO timestamp>.");
  }
  return { send, since };
}

export function requiresDeliveryReview(input: {
  previousHash: string | null; currentHash: string; firstAt: number; now: number; attempts: number;
}): boolean {
  return Boolean(input.previousHash && input.previousHash !== input.currentHash) ||
    input.now - input.firstAt > 20 * 3600000 || input.attempts > 8;
}

export function canRetryDelivery(status: number | null): boolean {
  return status === null || status === 408 || status === 429 || status >= 500;
}
