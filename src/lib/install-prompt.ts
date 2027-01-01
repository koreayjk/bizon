// Tracks whether this browser can install the app, for the "Add to home screen" hint.
// Browser only: import it from client components.

export type InstallMode = "none" | "prompt" | "ios" | "inapp";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const DISMISS_KEY = "install-hint-dismissed";
const listeners = new Set<() => void>();
let deferred: PromptEvent | null = null;
let installed = false;
let started = false;

const emit = () => listeners.forEach((l) => l());

/** Starts listening once. Call it early (root layout) because the browser fires the event only once. */
export function startInstallCapture() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep it so our own button can show the prompt
    deferred = e as PromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installed = true;
    emit();
  });
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

const wasDismissed = () => {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
};

export function getMode(): InstallMode {
  if (typeof window === "undefined") return "none";
  if (installed || wasDismissed() || isStandalone()) return "none";
  const ua = navigator.userAgent;
  // KakaoTalk, Naver, Instagram and Facebook open links in their own viewer, which cannot install anything.
  if (/KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|; Line\//i.test(ua)) return "inapp";
  if (deferred) return "prompt";
  const ios = /iPhone|iPad|iPod/i.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "none";
}

export const getServerMode = (): InstallMode => "none";

export async function install() {
  if (!deferred) return;
  const ev = deferred;
  deferred = null; // the browser allows one prompt per event
  emit();
  try {
    await ev.prompt();
    const { outcome } = await ev.userChoice;
    if (outcome === "accepted") installed = true;
  } catch {
    // closed or unsupported: nothing to do
  }
  emit();
}

export function dismiss() {
  try {
    localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    // private mode: hide it until the next visit
    installed = true;
  }
  emit();
}
