import { afterEach, expect, test, vi } from "vitest";

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const script = read("../../../public/theme-boot.js");
const root = document.documentElement;

// The page backgrounds are tokens, so the boot script cannot import them. Read their values from the token source
// instead, so the test fails when a design system update changes them.
const palette = read("../../../node_modules/@bolerish/tokens/src/color-palette.stylex.ts");
const themes = read("../../../node_modules/@bolerish/tokens/src/themes.stylex.ts");
const paletteValue = (name: string) => palette.match(new RegExp(`^\\s*${name}: "([^"]+)"`, "m"))?.[1];
const LIGHT = paletteValue("white");
const DARK = paletteValue("neutral900");

/** Run the boot script the way the page does: once, in `<head>`, with the cached theme and the system preference. */
function boot({ cached, systemDark }: { cached: string | null; systemDark: boolean }) {
  if (cached === null) localStorage.removeItem("newtab:theme-mode:cache");
  else localStorage.setItem("newtab:theme-mode:cache", cached);
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: systemDark })),
  );
  new Function(script)();
  return { background: root.style.getPropertyValue("--boot-background"), colorScheme: root.style.colorScheme };
}

afterEach(() => {
  root.removeAttribute("style");
  localStorage.clear();
});

test("a dark page gets the dark page color and color scheme before the app loads", () => {
  const expected = { background: DARK, colorScheme: "dark" };
  expect(boot({ cached: "dark", systemDark: false })).toEqual(expected);
  expect(boot({ cached: "system", systemDark: true })).toEqual(expected);
  expect(boot({ cached: null, systemDark: true })).toEqual(expected);
});

test("a light page gets white, even when the system prefers dark", () => {
  const expected = { background: LIGHT, colorScheme: "light" };
  expect(boot({ cached: "light", systemDark: true })).toEqual(expected);
  expect(boot({ cached: "system", systemDark: false })).toEqual(expected);
  expect(boot({ cached: null, systemDark: false })).toEqual(expected);
});

test("an unknown cached theme is treated as the system theme", () => {
  expect(boot({ cached: "sepia", systemDark: true }).colorScheme).toBe("dark");
  expect(boot({ cached: "sepia", systemDark: false }).colorScheme).toBe("light");
});

test("the colors are the page backgrounds of the design system's light and dark themes", () => {
  expect(LIGHT).toBeDefined();
  expect(DARK).toBeDefined();
  // The app paints the light page with bgSurface and the dark page with bgCanvas (see theme.ts).
  expect(themes).toContain("bgSurface: colorPalette.white");
  expect(themes).toContain("bgCanvas: colorPalette.neutral900");
});

test("the page falls back on that color until the theme styles set their own", () => {
  const css = read("../styles/global.css");
  const html = read("../../newtab/index.html");
  expect(css).toContain("background-color: var(--min-page-background, var(--boot-background))");
  expect(html).toContain("background-color: var(--min-page-background, var(--boot-background))");
});
