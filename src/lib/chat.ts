export type ChatMessage = { id: number; sender_company_id: string; body: string; created_at: string };

export const MESSAGE_SELECT = "id, sender_company_id, body, created_at";

/** How often an open chat looks for new messages while the live connection is down (ms). */
export const CHAT_POLL_MS = 6000;
/** Safety-net poll while the live connection is up, in case an event was missed (ms). */
export const CHAT_LIVE_POLL_MS = 30000;

/** A `messages` row as Realtime delivers it. */
export type RealtimeMessageRow = { id: number; conversation_id: string; sender_company_id: string; body: string; created_at: string };
export const fromRealtimeRow = (r: RealtimeMessageRow): ChatMessage => ({
  id: r.id,
  sender_company_id: r.sender_company_id,
  body: r.body,
  created_at: r.created_at,
});
