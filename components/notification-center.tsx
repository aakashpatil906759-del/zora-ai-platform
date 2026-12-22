"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { NotificationPreferences } from "@/components/notification-preferences";

type Notification = {
  id: string;
  event_type: string;
  title: string;
  body: string;
  href: string;
  created_at: string;
  read_at: string | null;
};

export function NotificationCenter() {
  const [items, setItems] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showPreferences, setShowPreferences] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/notifications", { cache: "no-store" });
      const body = await response.json() as { notifications?: Notification[]; unreadCount?: number; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not load notifications.");
      setItems(body.notifications ?? []);
      setUnreadCount(body.unreadCount ?? 0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function markRead(notificationId: string) {
    const selected = items.find(item => item.id === notificationId);
    if (!selected || selected.read_at) return;
    const response = await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId }),
    });
    if (!response.ok) {
      setError("Could not mark this notification as read.");
      return;
    }
    const now = new Date().toISOString();
    setItems(current => current.map(item => item.id === notificationId ? { ...item, read_at: now } : item));
    setUnreadCount(current => Math.max(0, current - 1));
  }

  async function markAllRead() {
    const response = await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (!response.ok) {
      setError("Could not mark notifications as read.");
      return;
    }
    const now = new Date().toISOString();
    setItems(current => current.map(item => ({ ...item, read_at: item.read_at ?? now })));
    setUnreadCount(0);
  }

  async function markUnread(notificationId: string) {
    try {
      const response = await fetch("/api/v1/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId, read: false }) });
      if (!response.ok) throw new Error("Could not mark this notification as unread.");
      setItems(current => current.map(item => item.id === notificationId ? { ...item, read_at: null } : item));
      setUnreadCount(current => current + 1);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update notification."); }
  }

  return (
    <div className="notification-center">
      <button className="notification-trigger" type="button" aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open} onClick={() => { setOpen(value => !value); if (!open) void load(); }}>
        <span aria-hidden="true">♧</span>
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {open && (
        <section className="notification-panel" aria-label="Notifications">
          <header>
            <div><strong>Notifications</strong><span>{unreadCount ? `${unreadCount} unread` : "You're all caught up"}</span></div>
            {unreadCount > 0 && <button type="button" onClick={() => void markAllRead()}>Mark all read</button>}
          </header>
          {error && <p className="notification-error" role="alert">{error}</p>}
          {loading ? <p className="notification-empty">Loading updates…</p> : items.length === 0
            ? <p className="notification-empty">Application and interview updates will appear here.</p>
            : <ul>
              {items.map(item => (
                <li key={item.id} className={item.read_at ? "notification-item" : "notification-item unread"}>
                  <Link href={item.href} onClick={() => { void markRead(item.id); setOpen(false); }}>
                    <strong>{item.title}</strong>
                    <p>{item.body}</p>
                    <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
                  </Link>
                  {item.read_at && <button type="button" className="notification-mark-unread" onClick={() => void markUnread(item.id)}>Mark unread</button>}
                </li>
              ))}
            </ul>}
          {showPreferences && <NotificationPreferences />}
          <footer><button type="button" onClick={() => setShowPreferences(v => !v)}>{showPreferences ? "Close settings" : "Preferences"}</button><button type="button" onClick={() => void load()}>Refresh</button></footer>
        </section>
      )}
    </div>
  );
}
