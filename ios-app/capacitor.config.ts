import type { CapacitorConfig } from "@capacitor/cli";

/**
 * iOS wrapper: a native shell that loads the live web app (no copy of the site inside the app), see ../docs/ios.md.
 * Placeholders until the name and domain are final: appId, appName, server.url, allowNavigation.
 */
const config: CapacitorConfig = {
  appId: "com.bizon.app",
  appName: "Bizon",
  // Required by Capacitor even though the app loads `server.url`; shown only if the site cannot be reached.
  webDir: "www",
  backgroundColor: "#f8fafc",
  server: {
    url: "https://bizon-mu.vercel.app",
    cleartext: false,
    allowNavigation: ["bizon-mu.vercel.app"],
  },
  plugins: {
    PushNotifications: {
      // Show a notification even while the app is open.
      presentationOptions: ["alert", "sound"],
    },
  },
  ios: {
    contentInset: "always",
    // The web app hides Google sign-in for this user agent (Google blocks sign-in inside embedded web views).
    appendUserAgent: "BizonApp",
  },
};

export default config;
