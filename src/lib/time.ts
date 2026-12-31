/** "3 hours ago" / "in 2 days" in the given locale. `now` is passed in so callers stay deterministic. */
export function relativeTime(date: Date, locale: string, now: number) {
  const diffSec = Math.round((date.getTime() - now) / 1000);
  const units = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ] as const;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, seconds] of units) {
    if (Math.abs(diffSec) >= seconds) return rtf.format(Math.round(diffSec / seconds), unit);
  }
  return rtf.format(0, "second");
}

/** Current time in ms. Pages read it once per request and pass it down. */
export const currentTime = () => Date.now();
