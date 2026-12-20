export type NotificationEmail = { to: string; subject: string; text: string };
export interface NotificationEmailProvider {
  send(message: NotificationEmail): Promise<{ providerMessageId: string }>;
}

// Delivery is deliberately opt-in. A future delivery worker must check preferences before calling this adapter.
export function createNotificationEmailProvider(): NotificationEmailProvider | null {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ZORA_NOTIFICATION_FROM;
  if (!key || !from) return null;
  return {
    async send(message) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error(`Email provider returned HTTP ${response.status}.`);
      const result: unknown = await response.json();
      if (!result || typeof result !== "object" || typeof (result as { id?: unknown }).id !== "string") throw new Error("Email provider returned an invalid response.");
      return { providerMessageId: (result as { id: string }).id };
    },
  };
}
