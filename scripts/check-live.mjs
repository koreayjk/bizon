// Checks a running copy of the site from the outside (nothing is written, no account needed):
//   node scripts/check-live.mjs https://bizon-mu.vercel.app        (or: npm run check:live -- <url>)
// Prints ok / WARN / FAIL per check and exits 1 when something FAILs. WARN means "not set up yet".
// Signing in, photo upload, realtime chat and e-mail need real accounts: see docs/go-live.md for those by hand.

const base = (process.argv[2] ?? process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
if (!/^https?:\/\//.test(base)) {
  console.error("usage: node scripts/check-live.mjs https://your-site.example");
  process.exit(2);
}

let failed = 0;
const out = (tag, msg) => console.log(`${tag.padEnd(5)} ${msg}`);
const ok = (msg) => out("ok", msg);
const warn = (msg) => out("WARN", msg);
const fail = (msg) => {
  failed++;
  out("FAIL", msg);
};

async function get(path, init = {}) {
  try {
    const res = await fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(20_000), ...init });
    return { res, text: init.method === "HEAD" ? "" : await res.text() };
  } catch (e) {
    return { res: null, text: "", error: String(e?.cause?.code ?? e?.message ?? e) };
  }
}

// --- pages that must exist
for (const [path, must] of [
  ["/en", "landing page (English)"],
  ["/ko", "landing page (Korean)"],
  ["/en/login", "login page"],
  ["/en/signup", "sign-up page"],
  ["/en/terms", "terms of service"],
  ["/en/privacy", "privacy policy"],
]) {
  const { res, error } = await get(path);
  if (!res) fail(`${must}: ${path} unreachable (${error})`);
  else if (res.status === 200) ok(`${must}: ${path} 200`);
  else fail(`${must}: ${path} answered ${res.status}`);
}

// --- install files
{
  const { res, text } = await get("/manifest.webmanifest");
  try {
    const m = JSON.parse(text);
    if (res.status === 200 && m.start_url && m.icons?.length && m.display) ok(`web app manifest: start_url ${m.start_url}, ${m.icons.length} icons`);
    else fail("web app manifest is missing start_url / icons / display");
  } catch {
    fail(`web app manifest is not JSON (status ${res?.status})`);
  }
}
{
  const { res, text } = await get("/sw.js");
  if (res?.status === 200 && /javascript/.test(res.headers.get("content-type") ?? "") && text.includes("push")) ok("service worker served as JavaScript (push handler present)");
  else fail(`service worker /sw.js not served properly (status ${res?.status}, ${res?.headers.get("content-type")})`);
}
{
  const { res, text } = await get("/.well-known/assetlinks.json");
  try {
    const arr = JSON.parse(text);
    if (res.status !== 200 || !Array.isArray(arr)) fail("assetlinks.json is not a JSON list");
    else if (arr.length === 0) warn("assetlinks.json is empty: add the Android signing fingerprint to config/android.ts (the Android app shows an address bar until then)");
    else ok(`assetlinks.json lists ${arr.length} app(s)`);
  } catch {
    fail(`assetlinks.json is not JSON (status ${res?.status})`);
  }
}
for (const icon of ["/icon.png", "/apple-icon.png", "/icons/icon-512.png"]) {
  const { res } = await get(icon, { method: "HEAD" });
  if (res?.status === 200 && /image\//.test(res.headers.get("content-type") ?? "")) ok(`${icon} is an image`);
  else fail(`${icon} missing (status ${res?.status})`);
}

// --- the server is wired to the database?
{
  const { res, text } = await get("/en/home");
  if (!res) fail("/en/home unreachable");
  else if (res.status >= 300 && res.status < 400 && /\/login/.test(res.headers.get("location") ?? "")) ok("signed-out visitors are sent from /en/home to the login page (Supabase keys are set)");
  else if (/Supabase is not configured/i.test(text)) warn("Supabase keys are missing on the server: signed-in screens say \"not configured\" (set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, then redeploy)");
  else fail(`/en/home answered ${res.status} without redirecting to login`);
}
for (const path of ["/en/market", "/en/directory", "/en/notifications", "/en/admin/errors", "/en/company"]) {
  const { res, text } = await get(path);
  const loggedOutSafe = (res && res.status >= 300 && res.status < 400) || /Supabase is not configured/i.test(text);
  if (loggedOutSafe) ok(`${path} is not readable when signed out`);
  else fail(`${path} answered ${res?.status} to a signed-out visitor`);
}

// --- machine endpoints are closed
{
  const { res } = await get("/api/notifications/dispatch", { method: "POST" });
  if (res?.status === 401) ok("notification sender refuses requests without the secret (401)");
  else if (res?.status === 503) warn("notification sender has no CRON_SECRET yet (503): e-mail/push are off until it is set");
  else fail(`notification sender answered ${res?.status} without a secret`);
  const bad = await get("/api/notifications/dispatch", { method: "POST", headers: { authorization: "Bearer wrong" } });
  if (bad.res?.status === 401 || bad.res?.status === 503) ok("notification sender refuses a wrong secret");
  else fail(`notification sender answered ${bad.res?.status} to a wrong secret`);
}
{
  const { res } = await get("/api/errors", { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example" }, body: "{}" });
  if (res && [204, 403].includes(res.status)) ok(`error reports from another origin are not accepted (${res.status})`);
  else fail(`/api/errors answered ${res?.status} to a foreign origin`);
}

// --- headers
{
  const { res } = await get("/en", { method: "HEAD" });
  const h = (k) => res?.headers.get(k);
  if (base.startsWith("https://")) {
    if (/max-age=\d+/.test(h("strict-transport-security") ?? "")) ok("HTTPS is enforced (Strict-Transport-Security)");
    else warn("no Strict-Transport-Security header");
  }
  if (h("x-powered-by")) warn(`X-Powered-By is sent (${h("x-powered-by")}); harmless but can be turned off`);
  if (h("x-frame-options") || /frame-ancestors/.test(h("content-security-policy") ?? "")) ok("clickjacking protection header present");
  else warn("no X-Frame-Options / frame-ancestors header (the site can be framed by other sites)");
}

// --- 404 is handled by the app
{
  const { res, text } = await get("/en/this-page-does-not-exist");
  if (res?.status === 404 && /<html/i.test(text)) ok("unknown pages give a proper 404 page");
  else fail(`unknown page answered ${res?.status}`);
}

console.log(failed ? `\n${failed} check(s) failed` : "\nno failures");
process.exit(failed ? 1 : 0);
