export const REPORT_TARGETS = ["post", "comment", "listing", "company"] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];
export const REPORT_REASONS = ["spam", "scam", "inappropriate", "contact_info", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const isReportTarget = (v: unknown): v is ReportTarget => (REPORT_TARGETS as readonly unknown[]).includes(v);
export const isReportReason = (v: unknown): v is ReportReason => (REPORT_REASONS as readonly unknown[]).includes(v);

/** `errors.*` keys the report and block functions can answer with. */
export const REPORT_ERRORS = ["cannot_report_self", "target_not_found", "already_reported", "too_many_reports", "not_allowed", "invalid_note"] as const;
export const reportError = (message: string | undefined) => REPORT_ERRORS.find((k) => message?.includes(k)) ?? "generic";
