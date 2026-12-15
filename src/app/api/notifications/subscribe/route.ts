import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  isMissingColumnError,
  mergePushSubscriptions,
  removePushSubscriptionsByEndpoint,
  sanitizePushSubscription,
  sanitizePushSubscriptionsList,
} from "@/lib/notifications";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Απαιτείται είσοδος με PIN." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const subscription = sanitizePushSubscription(body);
  if (!subscription) {
    return NextResponse.json(
      { error: "Μη έγκυρα στοιχεία ειδοποίησης συσκευής." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("app_settings")
    .select("push_subscriptions")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    if (isMissingColumnError(error)) {
      return NextResponse.json(
        {
          error:
            "Χρειάζεται η σύντομη ενημέρωση της βάσης δεδομένων στη Supabase πριν ενεργοποιηθούν οι ειδοποιήσεις.",
        },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Αδυναμία αποθήκευσης ειδοποίησης συσκευής." },
      { status: 500 }
    );
  }

  const current = sanitizePushSubscriptionsList(data?.push_subscriptions);
  const nextList = mergePushSubscriptions(current, subscription);

  const { error: updateError } = await supabase
    .from("app_settings")
    .update({
      push_subscriptions: nextList,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);

  if (updateError) {
    return NextResponse.json(
      { error: "Αδυναμία ενημέρωσης ειδοποιήσεων συσκευής." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    pushSubscriptionCount: nextList.length,
  });
}

export async function DELETE(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Απαιτείται είσοδος με PIN." }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { endpoint?: unknown };
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("app_settings")
    .select("push_subscriptions")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    if (isMissingColumnError(error)) {
      return NextResponse.json({ ok: true, pushSubscriptionCount: 0 });
    }
    return NextResponse.json(
      { error: "Αδυναμία απενεργοποίησης ειδοποίησης." },
      { status: 500 }
    );
  }

  const current = sanitizePushSubscriptionsList(data?.push_subscriptions);
  const nextList = endpoint
    ? removePushSubscriptionsByEndpoint(current, [endpoint])
    : [];

  const { error: updateError } = await supabase
    .from("app_settings")
    .update({
      push_subscriptions: nextList,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);

  if (updateError) {
    return NextResponse.json(
      { error: "Αδυναμία ενημέρωσης ειδοποιήσεων συσκευής." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    pushSubscriptionCount: nextList.length,
  });
}
