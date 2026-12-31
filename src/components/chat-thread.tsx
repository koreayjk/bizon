"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { loadMessagesAction, sendMessageAction } from "@/app/[locale]/(app)/deals/deal/[id]/chat/actions";
import { Alert, Button, Textarea } from "@/components/ui";
import { CHAT_POLL_MS, type ChatMessage } from "@/lib/chat";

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

  useEffect(() => {
    const timer = setInterval(poll, CHAT_POLL_MS);
    const onVisible = () => void poll();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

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
