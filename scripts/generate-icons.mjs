// Draws the temporary app icon and writes every PNG the app needs.
// Run: node scripts/generate-icons.mjs   (needs `sharp`, which Next.js already installs)
// When the final logo exists: replace mark() below (or feed in the logo SVG), keep the outputs.
import { mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

// Keep in sync with config/brand.ts (themeColor, backgroundColor).
const BG = "#334155";
const FG = "#ffffff";

// Two overlapping circles: two companies meeting, the overlap is the deal.
// Drawn inside a 512x512 box; `scale` shrinks it toward the centre (maskable safe zone).
function mark(scale) {
  const c = 256;
  const t = (v) => c + (v - c) * scale;
  const r = 104 * scale;
  return `
    <defs><clipPath id="a"><circle cx="${t(204)}" cy="${c}" r="${r}"/></clipPath></defs>
    <circle cx="${t(204)}" cy="${c}" r="${r}" fill="${FG}"/>
    <circle cx="${t(308)}" cy="${c}" r="${r}" fill="${FG}"/>
    <circle cx="${t(308)}" cy="${c}" r="${r}" fill="${BG}" clip-path="url(#a)"/>`;
}

// rounded: normal "any" icon with corners; full-bleed: maskable / iOS (the OS cuts the shape).
const svg = ({ rounded, scale }) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
    <rect width="512" height="512" ${rounded ? 'rx="112"' : ""} fill="${BG}"/>${mark(scale)}
  </svg>`;

const png = (opts, size, file) =>
  sharp(Buffer.from(svg(opts)), { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file);

mkdirSync("public/icons", { recursive: true });
await Promise.all([
  png({ rounded: true, scale: 1 }, 192, "public/icons/icon-192.png"),
  png({ rounded: true, scale: 1 }, 512, "public/icons/icon-512.png"),
  // Maskable: the important part must stay inside the centre 80% circle.
  png({ rounded: false, scale: 0.78 }, 512, "public/icons/icon-maskable-512.png"),
  png({ rounded: true, scale: 1 }, 512, "src/app/icon.png"),
  png({ rounded: false, scale: 0.86 }, 180, "src/app/apple-icon.png"),
  png({ rounded: true, scale: 1 }, 48, "/tmp/bizon-fav-48.png"),
  png({ rounded: true, scale: 1 }, 32, "/tmp/bizon-fav-32.png"),
]);
// favicon.ico (48 + 32) with ImageMagick when it is installed; otherwise the old one stays.
try {
  execFileSync("convert", ["/tmp/bizon-fav-48.png", "/tmp/bizon-fav-32.png", "src/app/favicon.ico"]);
} catch {
  console.warn("ImageMagick `convert` not found: favicon.ico not updated");
}
writeFileSync("public/icons/icon.svg", svg({ rounded: true, scale: 1 }));

// iOS wrapper (ios-app/): App Store icon 1024x1024 without transparency, and a plain launch image.
const IOS = "ios-app/ios/App/App/Assets.xcassets";
const opaque = (svgText, size, file) =>
  sharp(Buffer.from(svgText), { density: 384 }).resize(size, size).flatten({ background: BG }).removeAlpha().png({ compressionLevel: 9 }).toFile(file);
await opaque(svg({ rounded: false, scale: 0.86 }), 1024, `${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`);
// Launch image: the mark, small, centred on the brand colour (shown for a moment while the site loads).
const splash = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${BG}"/>${mark(0.32)}</svg>`;
for (const f of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) {
  await opaque(splash, 2732, `${IOS}/Splash.imageset/${f}`);
}
console.log("icons written");
