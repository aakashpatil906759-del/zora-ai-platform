import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function authenticatedUser() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null };
  return { supabase, user };
}

export async function GET() {
  try {
    const { supabase, user } = await authenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

    const [notifications, unread] = await Promise.all([
      supabase.from("user_notifications")
        .select("id,event_type,title,body,href,created_at,read_at")
        .eq("recipient_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase.from("user_notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", user.id)
        .is("read_at", null),
    ]);

    if (notifications.error || unread.error) {
      console.error("Notifications GET:", notifications.error?.message ?? unread.error?.message);
      return NextResponse.json({ error: "Notifications are not configured yet. Apply migration 0027." }, { status: 503 });
    }

    return NextResponse.json({
      notifications: notifications.data ?? [],
      unreadCount: unread.count ?? 0,
    });
  } catch (error) {
    console.error("Notifications GET error:", error);
    return NextResponse.json({ error: "Could not load notifications." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, user } = await authenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "A notification action is required." }, { status: 400 });
    }

    const input = body as { notificationId?: unknown; markAll?: unknown; read?: unknown };
    const readAt = new Date().toISOString();

    if (input.markAll === true) {
      const { error } = await supabase.from("user_notifications")
        .update({ read_at: readAt })
        .eq("recipient_id", user.id)
        .is("read_at", null);
      if (error) throw error;
      return NextResponse.json({ success: true, unreadCount: 0 });
    }

    if (typeof input.notificationId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.notificationId)) {
      return NextResponse.json({ error: "Choose a valid notification." }, { status: 400 });
    }

    const { data, error } = await supabase.from("user_notifications")
      .update({ read_at: input.read === false ? null : readAt })
      .eq("id", input.notificationId)
      .eq("recipient_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Notification not found." }, { status: 404 });
    return NextResponse.json({ success: true, id: data.id });
  } catch (error) {
    console.error("Notifications PATCH error:", error);
    return NextResponse.json({ error: "Could not update notification." }, { status: 500 });
  }
}
