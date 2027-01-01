import { android } from "@config/android";

// Digital Asset Links: tells Android that this site and the app belong together (needed for the full-screen app).
// The path has a dot, so the i18n proxy skips it (see the matcher in src/proxy.ts).
export const dynamic = "force-static";

export function GET() {
  const body =
    android.sha256Fingerprints.length === 0
      ? []
      : [
          {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: {
              namespace: "android_app",
              package_name: android.packageId,
              sha256_cert_fingerprints: android.sha256Fingerprints,
            },
          },
        ];
  return Response.json(body, { headers: { "cache-control": "public, max-age=3600" } });
}
