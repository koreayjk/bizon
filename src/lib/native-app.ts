import { headers } from "next/headers";

/**
 * True inside the iOS app (the Capacitor wrapper in ios-app/ adds "BizonApp" to the user agent).
 * Google refuses sign-in inside embedded web views, and Apple requires an equivalent option next to any
 * third-party login, so the iOS app offers e-mail sign-in only. See docs/ios.md.
 */
export async function isIosApp() {
  const ua = (await headers()).get("user-agent") ?? "";
  return ua.includes("BizonApp");
}

/**
 * Whether the "Continue with Google" button is shown: only when Google sign-in has been switched on in Supabase
 * (Authentication > Providers) AND GOOGLE_LOGIN=on is set on the server, and never inside the iOS app.
 * Without the switch the button leads to a raw "provider is not enabled" error page.
 */
export async function showGoogleLogin() {
  return process.env.GOOGLE_LOGIN?.trim().toLowerCase() === "on" && !(await isIosApp());
}
