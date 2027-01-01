import { createClient } from "@supabase/supabase-js";
import { getTranslations } from "next-intl/server";
import * as webpush from "web-push";
import { brand } from "../../../config/brand";
import { apnsConfig, createApnsClient, DEAD_TOKEN_REASONS, WRONG_ENVIRONMENT, type ApnsEnvironment } from "@/lib/notify/apns";
import { notificationHref, notificationTextKey } from "@/lib/notifications";

/**
 * Sends e-mail and browser push for notifications. Runs on the server only, with the service-role key
 * (never imported by client code). A notification is picked up once (`claim_notification_deliveries`),
 * so nothing is sent twice; a failed send is not retried.
 */

type Claimed = {
  id: number;
  type: string;
  payload: Record<string, unknown>;
  locale: string;
  email: string | null;
  email_enabled: boolean;
  push_enabled: boolean;
  subscriptions: { endpoint: string; p256dh: string; auth: string }[];
  devices: { token: string; environment: ApnsEnvironment }[]; // iPhone app installs
};

export type DispatchResult =
  | { status: "not_configured" | "no_channel" }
  | { status: "ok"; claimed: number; emails: number; pushes: number; apns: number; failed: number; removed: number };

const env = (k: string) => process.env[k]?.trim() || undefined;

export function channels() {
  const site = env("NEXT_PUBLIC_SITE_URL")?.replace(/\/$/, "");
  return {
    site,
    email: Boolean(env("RESEND_API_KEY") && env("EMAIL_FROM") && site),
    push: Boolean(env("VAPID_PUBLIC_KEY") && env("VAPID_PRIVATE_KEY") && env("VAPID_SUBJECT")),
    apns: apnsConfig() !== null,
  };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

async function sendEmail(to: string, subject: string, text: string, url: string, open: string) {
  const html = `<p>${esc(text)}</p><p><a href="${esc(url)}">${esc(open)}</a></p>`;
  const res = await fetch(env("EMAIL_API_URL") ?? "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env("EMAIL_FROM"), to: [to], subject, text: `${text}\n\n${url}`, html }),
  });
  return res.ok;
}

export async function dispatchNotifications(limit = 50): Promise<DispatchResult> {
  const url = env("NEXT_PUBLIC_SUPABASE_URL");
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return { status: "not_configured" };
  const ch = channels();
  if (!ch.email && !ch.push && !ch.apns) return { status: "no_channel" }; // nothing is claimed, so nothing is lost

  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.rpc("claim_notification_deliveries", { p_limit: limit });
  if (error) throw new Error("claim_failed");
  const rows = (data ?? []) as Claimed[];

  if (ch.push) webpush.setVapidDetails(env("VAPID_SUBJECT")!, env("VAPID_PUBLIC_KEY")!, env("VAPID_PRIVATE_KEY")!);

  const apnsCfg = ch.apns ? apnsConfig() : null;
  const apns = apnsCfg ? createApnsClient(apnsCfg) : null;
  const out = { claimed: rows.length, emails: 0, pushes: 0, apns: 0, failed: 0, removed: 0 };
  for (const n of rows) {
    const locale = n.locale === "ko" ? "ko" : "en";
    const t = await getTranslations({ locale, namespace: "notifications" });
    const text = t(notificationTextKey(n));
    const href = notificationHref(n) ?? "/notifications";
    const link = `${ch.site ?? ""}/${locale}${href}`;
    const title = brand.name;

    if (ch.email && n.email_enabled && n.email) {
      try {
        if (await sendEmail(n.email, `${brand.name}: ${text}`, text, link, t("emailOpen"))) out.emails++;
        else out.failed++;
      } catch {
        out.failed++;
      }
    }

    if (apns && n.push_enabled) {
      for (const d of n.devices ?? []) {
        const message = { title, body: text, url: `/${locale}${href}`, collapseId: `n${n.id}` };
        let env: ApnsEnvironment = d.environment === "sandbox" ? "sandbox" : "production";
        let res = await apns.send(d.token, env, message);
        if (!res.ok && res.reason === WRONG_ENVIRONMENT) {
          // Xcode builds use the sandbox server, TestFlight and the App Store the production one: try the other and remember.
          const other: ApnsEnvironment = env === "production" ? "sandbox" : "production";
          const retry = await apns.send(d.token, other, message);
          if (retry.ok) {
            env = other;
            res = retry;
            await admin.from("device_tokens").update({ environment: other }).eq("token", d.token);
          } else if (retry.reason === WRONG_ENVIRONMENT) res = retry;
        }
        if (res.ok) out.apns++;
        else if (res.status === 410 || DEAD_TOKEN_REASONS.includes(res.reason) || res.reason === WRONG_ENVIRONMENT) {
          await admin.from("device_tokens").delete().eq("token", d.token);
          out.removed++;
        } else out.failed++;
      }
    }

    if (ch.push && n.push_enabled) {
      for (const s of n.subscriptions) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ title, body: text, url: `/${locale}${href}`, tag: `n${n.id}` }),
            { TTL: 86400 },
          );
          out.pushes++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) {
            // The browser revoked this subscription: forget it.
            await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
            out.removed++;
          } else out.failed++;
        }
      }
    }
  }
  apns?.close();
  return { status: "ok", ...out };
}
