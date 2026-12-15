import { chromium } from "/Users/jeongmin-yeong/Developer.localized/bolerish/less/node_modules/playwright-core/index.mjs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const ext = "/Users/jeongmin-yeong/Developer.localized/bolerish/anew/.output/chrome-mv3";
const dir = await mkdtemp(join(tmpdir(), "anew-"));
const ctx = await chromium.launchPersistentContext(join(dir, "p"), {
  executablePath: "/Users/jeongmin-yeong/Library/Caches/ms-playwright/chromium-1155/chrome-mac/Chromium.app/Contents/MacOS/Chromium",
  headless: true, locale: "en-US", timezoneId: "Asia/Seoul", colorScheme: "dark",
  viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});
const worker = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
const id = new URL(worker.url()).host;

const photo = (a, b, c) => "data:image/svg+xml;utf8," + encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='320' height='200'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient><radialGradient id='r' cx='.7' cy='.35' r='.5'><stop offset='0' stop-color='${c}' stop-opacity='.9'/><stop offset='1' stop-color='${c}' stop-opacity='0'/></radialGradient></defs><rect width='320' height='200' fill='url(#g)'/><rect width='320' height='200' fill='url(#r)'/></svg>`);
const now = Date.now(), day = 864e5;
const feeds = {
  "https://design.example.com/feed": [
    ["Web Design Dev Advent Calendar for 2026", "A hand-picked set of small essays on CSS, motion and typography, one for each day of December.", photo("#5b2a1e", "#d0763a", "#ffd9a0"), 0.1],
    ["How We Write Fewer, Friendlier Release Notes", "A small team rewrites its changelog so people actually read it and know what to do next.", photo("#1a2a3a", "#3f7a9a", "#bfe6ff"), 0.3],
    ["Engineering Rubrics That Hold Up", "Writing down what good looks like, so reviews stop being a matter of taste.", photo("#2a2a2a", "#8a8a7a", "#fff2c9"), 1.1],
  ],
  "https://notes.example.com/feed": [
    ["Notes on keeping a calm desktop", "Fewer tabs, fewer panels and one place to start each session.", photo("#2d1f3d", "#9a5a8a", "#ffc6e6"), 0.6],
    ["A short history of the new tab page", "From a grid of thumbnails to a blank page you can make your own.", photo("#173323", "#5fa070", "#d6ffd6"), 1.6],
  ],
};
const cache = {};
for (const [url, items] of Object.entries(feeds)) {
  cache[url] = { fetchedAt: now, error: null, feedUrl: url, etag: null, lastModified: null,
    items: items.map(([title, summary, image, ago], i) => ({ id: url + i, title, url: url + "/" + i, summary, image, publishedAt: now - ago * day })) };
}
await worker.evaluate(async ({ feeds, cache }) => {
  const [root] = await chrome.bookmarks.getTree();
  const bar = root.children[0];
  const mk = (parentId, title, url) => chrome.bookmarks.create({ parentId, title, url });
  const dev = await mk(bar.id, "Develop");
  for (const [t, u] of [["GitHub", "https://github.com/"], ["React", "https://react.dev/"], ["MDN Web Docs", "https://developer.mozilla.org/"], ["Vercel", "https://vercel.com/"]]) await mk(dev.id, t, u);
  const des = await mk(bar.id, "Design");
  for (const [t, u] of [["Figma", "https://www.figma.com/"], ["Dribbble", "https://dribbble.com/"], ["Are.na", "https://www.are.na/"]]) await mk(des.id, t, u);
  const read = await mk(bar.id, "Read");
  await mk(read.id, "Web Design Dev", "https://design.example.com/feed");
  await mk(read.id, "Calm Notes", "https://notes.example.com/feed");
  await chrome.storage.local.set({
    "newtab:feed:sources:v1": { folderIds: [read.id], disabled: [] },
    "newtab:feed:cache:v1": cache,
  });
}, { feeds, cache });

const page = await ctx.newPage();
await page.goto(`chrome-extension://${id}/newtab.html`);
await page.waitForTimeout(2000);
await page.screenshot({ path: "raw-bookmarks.png" });
await page.keyboard.press("r");
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && e.textContent.startsWith("Access is needed"));
  let n = el; while (n.parentElement && n.parentElement.getBoundingClientRect().height < 80) n = n.parentElement;
  n.style.display = "none";
});
await page.waitForTimeout(300);
await page.screenshot({ path: "raw-rss.png" });
console.log((await page.evaluate(() => document.body.innerText)).slice(0, 800));
await ctx.close();
