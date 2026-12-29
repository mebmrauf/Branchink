import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getPublicAppUrl, parseDeviceFromUserAgent, verifySameOriginRequest } from "@branchink/core";
import { getDb, isDatabaseConfigured, pushSubscriptions } from "@branchink/db";
import { getCurrentWebSession } from "@/lib/session";

const saveSubscriptionSchema = z.object({
  endpoint: z.string().url().startsWith("https://").max(1000),
  keys: z.object({
    p256dh: z.string().min(10).max(256),
    auth: z.string().min(6).max(128),
  }),
});

const removeSubscriptionSchema = z.object({
  endpoint: z.string().url().max(1000),
});

export async function GET() {
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const vapidPublicKey =
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
    process.env.VAPID_PUBLIC_KEY?.trim() ||
    "";
  let count = 0;
  if (isDatabaseConfigured()) {
    const db = getDb();
    const rows = await db
      .select({ id: pushSubscriptions.id })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, session.sub))
      .limit(20);
    count = rows.length;
  }

  return NextResponse.json(
    {
      configured: Boolean(vapidPublicKey),
      vapidPublicKey: vapidPublicKey || null,
      subscriptionCount: count,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Unavailable right now." }, { status: 503 });
  }
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = saveSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid push subscription." }, { status: 400 });
  }

  const device = parseDeviceFromUserAgent(request.headers.get("user-agent"));
  const db = getDb();
  await db
    .insert(pushSubscriptions)
    .values({
      id: crypto.randomUUID(),
      userId: session.sub,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      deviceLabel: device.deviceLabel,
    })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: {
        userId: session.sub,
        p256dh: parsed.data.keys.p256dh,
        auth: parsed.data.keys.auth,
        deviceLabel: device.deviceLabel,
      },
    });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  if (!verifySameOriginRequest(request, getPublicAppUrl())) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Unavailable right now." }, { status: 503 });
  }
  const session = await getCurrentWebSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = removeSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid endpoint." }, { status: 400 });
  }

  const db = getDb();
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, session.sub), eq(pushSubscriptions.endpoint, parsed.data.endpoint)));

  return NextResponse.json({ ok: true });
}
