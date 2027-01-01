/**
 * Browser side of push inside the iPhone app (Capacitor wrapper in ios-app/). The app injects `window.Capacitor`
 * into the page, so the site needs no Capacitor package. In a normal browser every helper returns null/false.
 * See docs/push-native.md.
 */

type Listener = { remove: () => Promise<void> | void };
export type NativePushPlugin = {
  checkPermissions: () => Promise<{ receive: "prompt" | "prompt-with-rationale" | "granted" | "denied" }>;
  requestPermissions: () => Promise<{ receive: "prompt" | "prompt-with-rationale" | "granted" | "denied" }>;
  register: () => Promise<void>;
  addListener: (event: string, cb: (payload: never) => void) => Promise<Listener> | Listener;
};

type CapacitorGlobal = { isNativePlatform?: () => boolean; Plugins?: { PushNotifications?: NativePushPlugin } };

/** The push plugin when running inside the iPhone app, otherwise null. */
export function nativePush(): NativePushPlugin | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.PushNotifications ?? null;
}

/** localStorage keys: "on" means this phone asked for push (so the token is refreshed at every launch). */
export const NATIVE_PUSH_FLAG = "native-push";
export const NATIVE_PUSH_TOKEN = "native-push-token";

/** A path inside this app from a notification's data, or null. Only "/xx/..." paths are followed. */
export function safeAppPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return /^\/[a-z]{2}(\/[\w\-./]*)?$/i.test(value) && !value.includes("..") ? value : null;
}
