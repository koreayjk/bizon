import { connect, type ClientHttp2Session } from "node:http2";
import { createPrivateKey, sign } from "node:crypto";

/**
 * Apple push (APNs) for the iPhone app. Server only. Token-based auth: a JWT signed with the .p8 key from the
 * Apple Developer account. Uses only Node built-ins (http2, crypto). See docs/push-native.md.
 */

export type ApnsConfig = { keyId: string; teamId: string; bundleId: string; privateKey: string };
export type ApnsEnvironment = "production" | "sandbox";
export type ApnsResult = { ok: true } | { ok: false; status: number; reason: string };

const env = (k: string) => process.env[k]?.trim() || undefined;

/** The four values from the environment, or null while push for the iPhone app is not set up. */
export function apnsConfig(): ApnsConfig | null {
  const keyId = env("APNS_KEY_ID");
  const teamId = env("APNS_TEAM_ID");
  const bundleId = env("APNS_BUNDLE_ID");
  // The .p8 text is often saved on one line with "\n" in it.
  const privateKey = env("APNS_PRIVATE_KEY")?.replace(/\\n/g, "\n");
  return keyId && teamId && bundleId && privateKey ? { keyId, teamId, bundleId, privateKey } : null;
}

const b64u = (v: Buffer | string) => Buffer.from(v).toString("base64url");

/** Provider token (ES256). Apple wants it refreshed at most every 20 minutes and never older than 60. */
export function makeJwt(cfg: ApnsConfig, nowSeconds: number) {
  const head = b64u(JSON.stringify({ alg: "ES256", kid: cfg.keyId }));
  const body = b64u(JSON.stringify({ iss: cfg.teamId, iat: nowSeconds }));
  const signature = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(cfg.privateKey), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${b64u(signature)}`;
}

let cached: { keyId: string; iat: number; jwt: string } | null = null;
function jwtFor(cfg: ApnsConfig) {
  const now = Math.floor(Date.now() / 1000);
  if (!cached || cached.keyId !== cfg.keyId || now - cached.iat > 40 * 60) cached = { keyId: cfg.keyId, iat: now, jwt: makeJwt(cfg, now) };
  return cached.jwt;
}

/** The two servers; the overrides exist for tests only. */
const hostFor = (e: ApnsEnvironment) =>
  e === "sandbox"
    ? (env("APNS_SANDBOX_URL") ?? "https://api.sandbox.push.apple.com")
    : (env("APNS_PRODUCTION_URL") ?? "https://api.push.apple.com");

export type ApnsMessage = { title: string; body: string; url: string; collapseId?: string };

/** What goes to the phone. `url` is the page to open when the notification is tapped (a path inside the app). */
export function buildPayload(m: ApnsMessage) {
  return JSON.stringify({ aps: { alert: { title: m.title, body: m.body }, sound: "default" }, url: m.url });
}

/** Reasons after which the token is useless and should be forgotten. */
export const DEAD_TOKEN_REASONS = ["Unregistered", "DeviceTokenNotForTopic"];
/** Wrong server for this token (a sandbox token sent to production or the other way round). */
export const WRONG_ENVIRONMENT = "BadDeviceToken";

/** One connection per server for the whole run; call close() when done. */
export function createApnsClient(cfg: ApnsConfig) {
  const sessions = new Map<ApnsEnvironment, ClientHttp2Session>();
  const session = (e: ApnsEnvironment) => {
    let s = sessions.get(e);
    if (!s || s.closed || s.destroyed) {
      s = connect(hostFor(e));
      s.on("error", () => undefined); // a failed request reports its own error
      sessions.set(e, s);
    }
    return s;
  };

  function send(token: string, e: ApnsEnvironment, message: ApnsMessage): Promise<ApnsResult> {
    return new Promise((resolve) => {
      let done = false;
      const finish = (r: ApnsResult) => {
        if (!done) {
          done = true;
          resolve(r);
        }
      };
      try {
        const headers: Record<string, string | number> = {
          ":method": "POST",
          ":path": `/3/device/${token}`,
          authorization: `bearer ${jwtFor(cfg)}`,
          "apns-topic": cfg.bundleId,
          "apns-push-type": "alert",
          "apns-priority": "10",
          "apns-expiration": String(Math.floor(Date.now() / 1000) + 86400),
        };
        if (message.collapseId) headers["apns-collapse-id"] = message.collapseId.slice(0, 64);
        const req = session(e).request(headers);
        let status = 0;
        let text = "";
        req.setEncoding("utf8");
        req.setTimeout(10_000, () => {
          req.close();
          finish({ ok: false, status: 0, reason: "Timeout" });
        });
        req.on("response", (h) => (status = Number(h[":status"] ?? 0)));
        req.on("data", (c) => (text += c));
        req.on("error", () => finish({ ok: false, status: 0, reason: "ConnectionError" }));
        req.on("end", () => {
          if (status === 200) return finish({ ok: true });
          let reason = "Unknown";
          try {
            reason = (JSON.parse(text) as { reason?: string }).reason ?? reason;
          } catch {
            /* keep Unknown */
          }
          finish({ ok: false, status, reason });
        });
        req.end(buildPayload(message));
      } catch {
        finish({ ok: false, status: 0, reason: "ConnectionError" });
      }
    });
  }

  return {
    send,
    close() {
      for (const s of sessions.values()) s.close();
      sessions.clear();
    },
  };
}
