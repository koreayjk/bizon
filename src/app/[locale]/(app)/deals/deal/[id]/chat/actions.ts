"use server";

import { z } from "zod";
import { getAppContext } from "@/lib/app-context";
import { MESSAGE_SELECT, type ChatMessage } from "@/lib/chat";

const uuid = z.string().uuid();

export type SendResult = { message?: ChatMessage; error?: string };

/** Sends a message as my company. RLS lets only the two companies of the conversation write. */
export async function sendMessageAction(conversationId: string, rawBody: string): Promise<SendResult> {
  const { supabase, company } = await getAppContext();
  const id = uuid.safeParse(conversationId);
  const body = String(rawBody ?? "").trim();
  if (!id.success) return { error: "not_found" };
  if (body === "") return { error: "body_required" };
  if (body.length > 4000) return { error: "message_too_long" };

  const { data, error } = await supabase
    .from("messages")
    .insert({ conversation_id: id.data, sender_company_id: company.id, body })
    .select(MESSAGE_SELECT)
    .single();
  if (error || !data) return { error: "generic" };
  return { message: data as unknown as ChatMessage };
}

/** Messages newer than `afterId`, oldest first (polled by the chat screen). */
export async function loadMessagesAction(conversationId: string, afterId: number): Promise<ChatMessage[]> {
  const { supabase } = await getAppContext();
  const id = uuid.safeParse(conversationId);
  if (!id.success || !Number.isFinite(afterId)) return [];
  const { data } = await supabase
    .from("messages")
    .select(MESSAGE_SELECT)
    .eq("conversation_id", id.data)
    .gt("id", afterId)
    .order("id", { ascending: true })
    .limit(200);
  return (data ?? []) as unknown as ChatMessage[];
}
