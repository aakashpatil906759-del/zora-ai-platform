import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { defaultEmailPreferences, parseEmailPreferences } from "@/lib/notification-preferences";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    return NextResponse.json({ preferences: parseEmailPreferences(user.user_metadata?.zora_email_preferences) ?? defaultEmailPreferences }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Could not load preferences." }, { status: 500 }); }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const preferences = parseEmailPreferences(await request.json());
    if (!preferences) return NextResponse.json({ error: "Choose a value for each email category." }, { status: 400 });
    const { error: updateError } = await supabase.auth.updateUser({ data: { zora_email_preferences: preferences, zora_email_preferences_updated_at: new Date().toISOString() } });
    if (updateError) return NextResponse.json({ error: "Could not save preferences." }, { status: 503 });
    return NextResponse.json({ preferences });
  } catch { return NextResponse.json({ error: "Could not save preferences." }, { status: 500 }); }
}
