import { NextResponse } from "next/server";
import {
  isMissingColumnError,
  mergePushSubscriptions,
  removePushSubscriptionsByEndpoint,
  sanitizePushSubscription,
  sanitizePushSubscriptionsList,
} from "@/lib/notifications";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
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

  try {
    const supabase = getSupabaseAdmin();
    const auth = await resolveAuthenticatedProfile(supabase);

    if (!auth.authenticated) {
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

  if (auth.schemaReady && auth.profile) {
    const nowIso = new Date().toISOString();

    // Αφαιρούμε το ίδιο endpoint συσκευής από τυχόν άλλο προφίλ
    for (const other of auth.profiles) {
      if (other.id === auth.profile.id) continue;
      const otherSubs = sanitizePushSubscriptionsList(other.push_subscriptions);
      const filtered = removePushSubscriptionsByEndpoint(otherSubs, [
        subscription.endpoint,
      ]);
      if (filtered.length !== otherSubs.length) {
        await supabase
          .from("profiles")
          .update({ push_subscriptions: filtered, updated_at: nowIso })
          .eq("id", other.id);
      }
    }

    const current = sanitizePushSubscriptionsList(auth.profile.push_subscriptions);
    const nextList = mergePushSubscriptions(current, subscription);

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        push_subscriptions: nextList,
        updated_at: nowIso,
      })
      .eq("id", auth.profile.id);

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

  // Legacy fallback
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
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const auth = await resolveAuthenticatedProfile(supabase);

    if (!auth.authenticated) {
      return NextResponse.json({ error: "Απαιτείται είσοδος με PIN." }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      endpoint?: unknown;
      all?: unknown;
    };
    const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : "";
    const clearAll = body?.all === true;

    if (!endpoint && !clearAll) {
      return NextResponse.json(
        { error: "Δεν βρέθηκε ενεργή συνδρομή ειδοποιήσεων σε αυτή τη συσκευή." },
        { status: 400 }
      );
    }

    if (auth.schemaReady && auth.profile) {
      const current = sanitizePushSubscriptionsList(auth.profile.push_subscriptions);
      const nextList = clearAll
        ? []
        : removePushSubscriptionsByEndpoint(current, [endpoint]);

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        push_subscriptions: nextList,
        updated_at: new Date().toISOString(),
      })
      .eq("id", auth.profile.id);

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

  // Legacy fallback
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
  const nextList = clearAll
    ? []
    : removePushSubscriptionsByEndpoint(current, [endpoint]);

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
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}
