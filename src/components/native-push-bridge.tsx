"use client";

import { useEffect } from "react";
import { registerDeviceTokenAction } from "@/app/[locale]/(app)/notifications/settings/actions";
import { useRouter } from "@/i18n/navigation";
import { NATIVE_PUSH_FLAG, NATIVE_PUSH_TOKEN, nativePush, safeAppPath } from "@/lib/native-push";

/**
 * Inside the iPhone app only (renders nothing):
 *  - tapping a notification opens the page named in it;
 *  - when this phone asked for push, its token is refreshed at every launch (Apple may change it).
 */
export function NativePushBridge() {
  const router = useRouter();

  useEffect(() => {
    const native = nativePush();
    if (!native) return;
    const listeners: { remove: () => Promise<void> | void }[] = [];
    let alive = true;
    const keep = (l: Promise<{ remove: () => Promise<void> | void }> | { remove: () => Promise<void> | void }) =>
      Promise.resolve(l).then((x) => (alive ? listeners.push(x) : x.remove()));

    void keep(
      native.addListener("pushNotificationActionPerformed", ((a: { notification?: { data?: { url?: unknown } } }) => {
        const path = safeAppPath(a.notification?.data?.url);
        // router.push would add the locale again: the path already starts with it, so navigate the page itself.
        if (path) window.location.assign(path);
        else router.push("/notifications");
      }) as never),
    );

    if (localStorage.getItem(NATIVE_PUSH_FLAG) === "on") {
      void keep(
        native.addListener("registration", ((t: { value: string }) => {
          if (t.value === localStorage.getItem(NATIVE_PUSH_TOKEN)) return;
          void registerDeviceTokenAction(t.value).then((r) => {
            if (r.ok) localStorage.setItem(NATIVE_PUSH_TOKEN, t.value);
          });
        }) as never),
      );
      void native.checkPermissions().then((p) => {
        if (p.receive === "granted") void native.register().catch(() => undefined);
      });
    }

    return () => {
      alive = false;
      listeners.forEach((l) => void l.remove());
    };
  }, [router]);

  return null;
}
