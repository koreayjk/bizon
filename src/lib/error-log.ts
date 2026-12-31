/**
 * Error monitoring without an outside service. Errors are sent to the `log_error` database function,
 * which groups identical ones. Text is scrubbed first so personal data does not end up in the log.
 */

const MAX_MESSAGE = 500;
const MAX_STACK = 4000;

/** Removes e-mail addresses, ids, tokens and long numbers (phone numbers, card numbers). */
export function scrub(text: string | null | undefined, max: number): string {
  return String(text ?? "")
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id")
    .replace(/eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]*/g, "[token]")
    .replace(/\b(sb|sk|pk|re)_[\w-]{8,}/gi, "[key]")
    .replace(/\d[\d\s().-]{6,}\d/g, "[number]")
    .slice(0, max);
}

/** `/ko/market/<uuid>?q=tea` -> `/ko/market/:id`, so one broken page is one error, whoever opens it. */
export function normalizePath(path: string | null | undefined): string {
  return String(path ?? "")
    .split(/[?#]/)[0]
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ":id")
    .slice(0, 300);
}

/** Errors that are part of normal operation or browser noise, not bugs. */
export function isNoise(message: string): boolean {
  return /NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR_FALLBACK|ResizeObserver loop|^Script error\.?$|Failed to fetch|NetworkError|Load failed|AbortError|ChunkLoadError/i.test(message);
}

export type ErrorReport = { source: "server" | "client"; message: string; stack?: string | null; path?: string | null };

export const cleanReport = (r: ErrorReport) => ({
  p_source: r.source,
  p_message: scrub(r.message, MAX_MESSAGE),
  p_stack: r.stack ? scrub(r.stack, MAX_STACK) : null,
  p_path: normalizePath(r.path) || null,
});

/** For the server (instrumentation): a plain request with the public key. Never throws. */
export async function reportServerError(r: ErrorReport) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key || url.includes("YOUR-PROJECT-REF") || isNoise(r.message)) return;
    await fetch(`${url}/rest/v1/rpc/log_error`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: key, authorization: `Bearer ${key}` },
      body: JSON.stringify(cleanReport(r)),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Reporting must never cause errors of its own.
  }
}
