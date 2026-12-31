import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { dispatchNotifications } from "@/lib/notify/dispatch";

export const dynamic = "force-dynamic";

/**
 * Sends pending e-mail and push notifications. Called on a schedule (Vercel Cron or Supabase pg_cron),
 * never by a browser: the caller must send `Authorization: Bearer <CRON_SECRET>`.
 */
async function handle(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    const result = await dispatchNotifications();
    return NextResponse.json(result, { status: result.status === "not_configured" ? 503 : 200 });
  } catch {
    return NextResponse.json({ error: "dispatch_failed" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
