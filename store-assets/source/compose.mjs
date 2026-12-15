import { chromium } from "/Users/jeongmin-yeong/Developer.localized/bolerish/less/node_modules/playwright-core/index.mjs";
import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const b64 = async (p) => `data:image/png;base64,${(await readFile(p)).toString("base64")}`;
const [logo, rss, bm] = await Promise.all([
  "/Users/jeongmin-yeong/Developer.localized/bolerish/anew/public/logo.png", "raw-rss.png", "raw-bookmarks.png",
].map(b64));
const browser = await chromium.launch({
  executablePath: "/Users/jeongmin-yeong/Library/Caches/ms-playwright/chromium-1155/chrome-mac/Chromium.app/Contents/MacOS/Chromium",
});
// 1) logo: darkness -> alpha, trimmed to the glyph
const lp = await browser.newPage();
const logoDataUrl = await lp.evaluate(async (src) => {
  const img = new Image(); img.src = src; await img.decode();
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const x = c.getContext("2d"); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0;
  for (let i = 0; i < d.data.length; i += 4) {
    const a = Math.max(0, Math.min(255, Math.round((248 - d.data[i]) * 255 / (248 - 52))));
    d.data[i] = 24; d.data[i + 1] = 24; d.data[i + 2] = 27; d.data[i + 3] = a;
    if (a > 40) { const p = i / 4, px = p % c.width, py = (p / c.width) | 0; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  }
  x.putImageData(d, 0, 0);
  const o = document.createElement("canvas"); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext("2d").drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return o.toDataURL("image/png");
}, logo);
await lp.close();

const html = `<!doctype html><html lang="en"><meta charset="utf-8"><style>
*{box-sizing:border-box}
html,body{margin:0;background:#fff}
.tile{position:relative;width:440px;height:280px;overflow:hidden;background:#fff;color:#0b0c0e;font-family:-apple-system,"SF Pro Display","Helvetica Neue",Arial,sans-serif}
.logo{position:absolute;left:23px;top:24px;height:27px}
h1{position:absolute;left:23px;top:72px;margin:0;font-size:22px;line-height:1.22;font-weight:600;letter-spacing:-.6px}
.shot{position:absolute;margin:0;overflow:hidden;background:#08090b;border:1px solid #2a2b30;border-radius:6px 0 0 0}
.shot img{display:block;position:absolute;max-width:none}
.back{left:236px;top:66px;width:240px;height:260px}
.back img{width:384px;left:-26px;top:-24px}
.front{left:112px;top:138px;width:360px;height:200px;box-shadow:-6px -4px 18px rgba(0,0,0,.18)}
.front img{width:384px;left:-26px;top:-24px}
</style><main class="tile"><img class="logo" src="${logoDataUrl}" alt=""><h1>Your bookmarks,<br>one calm new tab</h1>
<figure class="shot back"><img src="${bm}" alt=""></figure>
<figure class="shot front"><img src="${rss}" alt=""></figure></main></html>`;
const page = await browser.newPage({ viewport: { width: 440, height: 280 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
assert.equal(await page.locator("h1").evaluate((e) => e.scrollHeight <= e.clientHeight + 1), true);
await page.screenshot({ path: "promo-anew-440x280.png" });
await writeFile("promo-anew-440x280.html", html);
const png = await readFile("promo-anew-440x280.png");
console.log(png.readUInt32BE(16), png.readUInt32BE(20), "depth", png[24], "colortype", png[25]);
await browser.close();
