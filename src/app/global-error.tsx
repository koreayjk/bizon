"use client";

import { useEffect } from "react";
import { sendClientError } from "@/components/error-reporter";

/** Last resort when even the layout fails. No translations or styles are available here. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    sendClientError(error.message, error.stack);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", textAlign: "center" }}>
        <h1 style={{ fontSize: "1.25rem" }}>Something went wrong / 문제가 발생했습니다</h1>
        <p>Please try again. / 잠시 후 다시 시도해 주세요.</p>
        <button type="button" onClick={reset} style={{ minHeight: 44, padding: "0 1.25rem", fontSize: "1rem" }}>
          Retry / 다시 시도
        </button>
      </body>
    </html>
  );
}
