export type ChatMessage = { id: number; sender_company_id: string; body: string; created_at: string };

export const MESSAGE_SELECT = "id, sender_company_id, body, created_at";

/** How often an open chat looks for new messages (ms). */
export const CHAT_POLL_MS = 6000;
