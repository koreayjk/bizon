"use client";

import { useEffect } from "react";

const sent = new Set<string>();

/** Sends an error to the server once per page load per kind of error (max 5). */
export function sendClientError(message: string, stack?: string | null) {
  const key = message.slice(0, 120);
  if (!message || sent.has(key) || sent.size >= 5) return;
  sent.add(key);
  try {
    void fetch("/api/errors", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message, stack: stack ?? null, path: window.location.pathname }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // ignore
  }
}

/** Catches errors that no React error boundary sees: event handlers, timers, rejected promises. */
export function ErrorReporter() {
  useEffect(() => {
    // e.message is "Uncaught Error: ..."; the error object has the clean text.
    const onError = (e: ErrorEvent) => sendClientError((e.error as Error | undefined)?.message || e.message, (e.error as Error | undefined)?.stack);
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason as { message?: string; stack?: string } | string | undefined;
      sendClientError(typeof r === "string" ? r : (r?.message ?? "Unhandled promise rejection"), typeof r === "string" ? null : r?.stack);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
