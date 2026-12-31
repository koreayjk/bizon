import type { Instrumentation } from "next";

/** Called by Next.js for every error on the server (pages, actions, route handlers). */
export const onRequestError: Instrumentation.onRequestError = async (err, request) => {
  const { reportServerError } = await import("@/lib/error-log");
  const e = err as { message?: string; stack?: string; digest?: string };
  await reportServerError({
    source: "server",
    message: e.message ?? String(err),
    stack: e.stack,
    path: request.path,
  });
};
