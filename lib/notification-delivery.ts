import type { NotificationCategory } from "./notification-preferences";

export function notificationCategory(eventType: string): NotificationCategory {
  if (eventType.startsWith("application_")) return "applications";
  if (eventType.startsWith("interview_") || eventType.startsWith("ai_interview_")) return "interviews";
  if (eventType.startsWith("candidate_contact_") || eventType.startsWith("contact_")) return "introductions";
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
