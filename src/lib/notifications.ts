export type NotificationRow = {
  id: number;
  type: string;
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};

export const NOTIFICATION_TYPES = [
  "quote_received",
  "quote_accepted",
  "quote_rejected",
  "message_received",
  "verification_reviewed",
  "deal_completed",
  "deal_cancelled",
  "review_received",
  "verification_submitted",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const isNotificationType = (v: string): v is NotificationType => (NOTIFICATION_TYPES as readonly string[]).includes(v);

const str = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

/** Where a notification leads, built only from validated ids in its payload. */
export function notificationHref(n: Pick<NotificationRow, "type" | "payload">): string | null {
  const p = n.payload ?? {};
  switch (n.type) {
    case "quote_received":
    case "quote_rejected": {
      const rfq = str(p.rfq_id);
      return rfq ? `/deals/${rfq}` : null;
    }
    case "quote_accepted":
    case "deal_completed":
    case "deal_cancelled":
    case "review_received": {
      const deal = str(p.deal_id);
      return deal ? `/deals/deal/${deal}` : null;
    }
    case "message_received": {
      const deal = str(p.deal_id);
      return deal ? `/deals/deal/${deal}/chat` : null;
    }
    case "verification_reviewed":
      return "/company/verification";
    case "verification_submitted":
      return "/admin/verifications";
    default:
      return null;
  }
}

export const MAX_BADGE = 99;
