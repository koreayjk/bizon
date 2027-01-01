"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  registerDeviceTokenAction,
  removePushSubscriptionAction,
  savePushSubscriptionAction,
  unregisterDeviceTokenAction,
} from "@/app/[locale]/(app)/notifications/settings/actions";
import { Alert, Button } from "@/components/ui";
import { NATIVE_PUSH_FLAG, NATIVE_PUSH_TOKEN, nativePush } from "@/lib/native-push";

type Status = "checking" | "unsupported" | "not_configured" | "denied" | "off" | "on";

const toKey = (base64Url: string) => {
  const pad = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob((base64Url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const b64 = (buf: ArrayBuffer | null) => {
  if (!buf) return "";
  let s = "";
  new Uint8Array(buf).forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** Turns browser push on or off for this device. */
export function PushSetup({ vapidPublicKey }: { vapidPublicKey: string | null }) {
  const t = useTranslations("notifications.settings");
  const [status, setStatus] = useState<Status>("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [inApp, setInApp] = useState(false); // inside the iPhone app (known only in the browser, so not during the first render)

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let next: Status;
      const native = nativePush();
      if (native) {
        if (!cancelled) setInApp(true);
        // iPhone app: push goes through Apple, not the browser.
        const { receive } = await native.checkPermissions();
        next = receive === "denied" ? "denied" : receive === "granted" && localStorage.getItem(NATIVE_PUSH_FLAG) === "on" ? "on" : "off";
      } else if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) next = "unsupported";
      else if (!vapidPublicKey) next = "not_configured";
      else if (Notification.permission === "denied") next = "denied";
      else {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        next = (await reg?.pushManager.getSubscription()) ? "on" : "off";
      }
      if (!cancelled) setStatus(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [vapidPublicKey]);

  /** iPhone app: ask permission, let Apple hand out a token, save it. The app bridge (NativePushBridge) keeps it fresh. */
  async function enableNative() {
    const native = nativePush();
    if (!native) return;
    setBusy(true);
    setError(false);
    try {
      const { receive } = await native.requestPermissions();
      if (receive !== "granted") return setStatus(receive === "denied" ? "denied" : "off");
      const token = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("no_token")), 15000);
        Promise.resolve(
          native.addListener("registration", ((t: { value: string }) => {
            clearTimeout(timer);
            resolve(t.value);
          }) as never),
        ).catch(reject);
        native.register().catch(reject);
      });
      const res = await registerDeviceTokenAction(token);
      if (!res.ok) throw new Error("save_failed");
      localStorage.setItem(NATIVE_PUSH_FLAG, "on");
      localStorage.setItem(NATIVE_PUSH_TOKEN, token);
      setStatus("on");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function disableNative() {
    setBusy(true);
    setError(false);
    try {
      const token = localStorage.getItem(NATIVE_PUSH_TOKEN);
      if (token) await unregisterDeviceTokenAction(token);
      localStorage.removeItem(NATIVE_PUSH_FLAG);
      localStorage.removeItem(NATIVE_PUSH_TOKEN);
      setStatus("off");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function enable() {
    if (nativePush()) return enableNative();
    if (!vapidPublicKey) return;
    setBusy(true);
    setError(false);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setStatus(permission === "denied" ? "denied" : "off");
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(vapidPublicKey) }));
      const res = await savePushSubscriptionAction({ endpoint: sub.endpoint, p256dh: b64(sub.getKey("p256dh")), auth: b64(sub.getKey("auth")) });
      if (!res.ok) throw new Error("save_failed");
      setStatus("on");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    if (nativePush()) return disableNative();
    setBusy(true);
    setError(false);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscriptionAction(sub.endpoint);
        await sub.unsubscribe();
      }
      setStatus("off");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2" data-push-status={status}>
      {error && <Alert>{t("pushError")}</Alert>}
      <p className="text-sm text-muted">{t(`device.${status === "denied" && inApp ? "deniedApp" : status}` as "device.off")}</p>
      {status === "off" && (
        <Button type="button" variant="secondary" disabled={busy} onClick={enable}>
          {t("enableDevice")}
        </Button>
      )}
      {status === "on" && (
        <Button type="button" variant="secondary" disabled={busy} onClick={disable}>
          {t("disableDevice")}
        </Button>
      )}
    </div>
  );
}
