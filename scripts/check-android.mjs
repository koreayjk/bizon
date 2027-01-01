// Fails when config/android.ts and android/twa-manifest.json disagree: a wrong package id silently breaks the
// full-screen (no address bar) mode. Run with `npm run check:android`.
import { readFileSync } from "node:fs";

const cfg = readFileSync(new URL("../config/android.ts", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../android/twa-manifest.json", import.meta.url), "utf8"));
const id = /packageId:\s*"([^"]+)"/.exec(cfg)?.[1];
const problems = [];
if (!id) problems.push("config/android.ts has no packageId");
if (id && id !== manifest.packageId) problems.push(`packageId differs: config ${id} / twa-manifest ${manifest.packageId}`);
if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(manifest.packageId ?? "")) problems.push("packageId is not a valid Android package name");
if (manifest.startUrl !== "/home") problems.push("startUrl should match the web manifest start_url (/home)");
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("android config OK");
