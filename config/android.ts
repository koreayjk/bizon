/**
 * Android app (Trusted Web Activity) settings, see docs/android.md.
 * `packageId` must equal `packageId` in android/twa-manifest.json and can never change once the app is on Google Play.
 * `sha256Fingerprints`: SHA-256 fingerprints of the certificates that sign the app (public values, not secrets).
 * Get them from Google Play Console (App signing) and from your upload key; without the right one Android shows
 * a browser address bar on top of the app instead of the full-screen app.
 */
export const android = {
  packageId: "com.bizon.app",
  sha256Fingerprints: [] as string[],
} as const;
