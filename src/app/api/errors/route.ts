import { NextResponse } from "next/server";
import { cleanReport, isNoise } from "@/lib/error-log";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

const hits = new Map<string, { n: number; reset: number }>();
const LIMIT = 30; // reports per minute per address, best effort (each server instance counts for itself)

/** Receives error reports from the browser. Signed-in users are recorded by account id. */
export async function POST(req: Request) {
  if (!getSupabaseEnv()) return new NextResponse(null, { status: 204 });

  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return new NextResponse(null, { status: 403 });

  const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) hits.set(ip, { n: 1, reset: now + 60_000 });
  else if (++h.n > LIMIT) return new NextResponse(null, { status: 429 });
  if (hits.size > 5000) hits.clear();

  const text = await req.text();
  if (text.length > 20_000) return new NextResponse(null, { status: 413 });
  let body: { message?: unknown; stack?: unknown; path?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const message = typeof body.message === "string" ? body.message : "";
  if (!message || isNoise(message)) return new NextResponse(null, { status: 204 });

  try {
    const supabase = await createClient();
    await supabase.rpc(
      "log_error",
      cleanReport({
        source: "client",
        message,
        stack: typeof body.stack === "string" ? body.stack : null,
        path: typeof body.path === "string" ? body.path : null,
      }),
    );
  } catch {
    // never fail loudly
  }
  return new NextResponse(null, { status: 204 });
}
