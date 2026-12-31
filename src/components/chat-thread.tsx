"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { loadMessagesAction, sendMessageAction } from "@/app/[locale]/(app)/deals/deal/[id]/chat/actions";
import { Alert, Button, Textarea } from "@/components/ui";
import { CHAT_LIVE_POLL_MS, CHAT_POLL_MS, fromRealtimeRow, type ChatMessage, type RealtimeMessageRow } from "@/lib/chat";
import { createClient } from "@/lib/supabase/client";

const lastId = (list: ChatMessage[]) => (list.length ? list[list.length - 1].id : 0);

/** Appends only messages not already shown (a poll and a send can return the same row). */
const merge = (list: ChatMessage[], incoming: ChatMessage[]) => {
  const seen = new Set(list.map((m) => m.id));
  const fresh = incoming.filter((m) => !seen.has(m.id));
  return fresh.length ? [...list, ...fresh].sort((a, b) => a.id - b.id) : list;
};

export function ChatThread({
  conversationId,
  myCompanyId,
  initial,
}: {
  conversationId: string;
  myCompanyId: string;
  initial: ChatMessage[];
}) {
  const t = useTranslations("deals.chat");
  const te = useTranslations("errors");
  const locale = useLocale();
  const [messages, setMessages] = useState(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [pending, startTransition] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);
  const latest = useRef(lastId(initial));
  const polling = useRef(false);
  useEffect(() => {
    latest.current = lastId(messages);
  }, [messages]);

  const poll = useCallback(async () => {
    if (polling.current || document.visibilityState !== "visible") return;
    polling.current = true;
    try {
      const fresh = await loadMessagesAction(conversationId, latest.current);
      if (fresh.length) setMessages((list) => merge(list, fresh));
    } finally {
      polling.current = false;
    }
  }, [conversationId]);

  // Live updates: new rows arrive over Realtime (RLS limits them to this deal's two companies). Polling stays as a
  // fallback: every few seconds while the connection is down, rarely while it is up.
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const schedule = (ms: number) => {
      if (timer) clearInterval(timer);
      timer = setInterval(poll, ms);
    };
    schedule(CHAT_POLL_MS);
    const onVisible = () => void poll();
    document.addEventListener("visibilitychange", onVisible);

    let cleanup = () => {};
    try {
      const supabase = createClient();
      const channel = supabase
        .channel(`chat:${conversationId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
          (payload) => setMessages((list) => merge(list, [fromRealtimeRow(payload.new as RealtimeMessageRow)])),
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            setLive(true);
            schedule(CHAT_LIVE_POLL_MS);
            void poll(); // catch up on anything sent while connecting
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            setLive(false);
            schedule(CHAT_POLL_MS);
          }
        });
      cleanup = () => void supabase.removeChannel(channel);
    } catch {
      // not configured: polling alone keeps the chat working
    }
    return () => {
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      cleanup();
    };
  }, [poll, conversationId]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  function send() {
    const body = text.trim();
    if (!body || pending) return;
    setError(null);
    startTransition(async () => {
      const res = await sendMessageAction(conversationId, body);
      if (res.message) {
        setMessages((list) => merge(list, [res.message!]));
        setText("");
      } else {
        setError(res.error ?? "generic");
      }
    });
  }

  const fmt = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" });

  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-center gap-1.5 text-xs text-muted" data-live={live ? "on" : "off"}>
        <span className={`h-2 w-2 rounded-full ${live ? "bg-emerald-500" : "bg-brand-200"}`} aria-hidden />
        {live ? t("live") : t("connecting")}
      </p>
      <div className="space-y-3" aria-live="polite">
        {messages.length === 0 && <p className="rounded-xl border border-line bg-surface p-5 text-center text-muted">{t("empty")}</p>}
        {messages.map((m) => {
          const mine = m.sender_company_id === myCompanyId;
          return (
            <div key={m.id} className={mine ? "flex justify-end" : "flex justify-start"}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 ${mine ? "bg-brand-600 text-white" : "border border-line bg-surface text-ink"}`}>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p suppressHydrationWarning className={`mt-1 text-xs ${mine ? "text-brand-200" : "text-muted"}`}>
                  {fmt.format(new Date(m.created_at))}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="sticky bottom-20 space-y-2 rounded-xl border border-line bg-surface p-3 shadow-sm"
      >
        {error && <Alert>{te(error as "generic")}</Alert>}
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              send();
            }
          }}
          rows={2}
          maxLength={4000}
          placeholder={t("placeholder")}
          aria-label={t("placeholder")}
          className="min-h-16!"
        />
        <Button type="submit" disabled={pending || text.trim() === ""} className="w-full">
          {t("send")}
        </Button>
      </form>
    </div>
  );
}
