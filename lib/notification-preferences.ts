export const notificationCategories = ["applications", "interviews", "introductions", "assessments", "other"] as const;
export type NotificationCategory = typeof notificationCategories[number];
export type EmailPreferences = Record<NotificationCategory, boolean>;

export const defaultEmailPreferences: EmailPreferences = {
  applications: false, interviews: false, introductions: false, assessments: false, other: false,
};

export function parseEmailPreferences(value: unknown): EmailPreferences | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (!notificationCategories.every(key => typeof input[key] === "boolean")) return null;
  return Object.fromEntries(notificationCategories.map(key => [key, input[key]])) as EmailPreferences;
}
