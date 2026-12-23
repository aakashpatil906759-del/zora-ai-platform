export type PilotInquiry = { name: string; email: string; company: string; role: string; timeline: string };

export function isContactEmail(value: string | undefined): value is string {
  return Boolean(value && value.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value));
}

export function buildPilotEmail(contact: string, inquiry: PilotInquiry): string | null {
  const fields = Object.fromEntries(Object.entries(inquiry).map(([key, value]) => [key, value.trim()])) as PilotInquiry;
  if (!isContactEmail(contact) || !isContactEmail(fields.email) || !fields.name || !fields.company || !fields.role ||
    Object.values(fields).some(value => value.length > 160 || /[\r\n]/.test(value))) return null;
  const subject = "Zora hiring pilot inquiry";
  const body = ["Hello Zora team,", "", "I would like to discuss a hiring pilot.", "",
    `Name: ${fields.name}`, `Work email: ${fields.email}`, `Company: ${fields.company}`,
    `Role to hire: ${fields.role}`, `Timeline: ${fields.timeline || "To discuss"}`].join("\n");
  return `mailto:${encodeURIComponent(contact).replace(/%40/g, "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
