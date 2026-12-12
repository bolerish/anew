// Runs in the page's <head> before the first paint, so a dark page never flashes white while the app loads.
// It stays a plain file because extension pages cannot run inline scripts. It reads the theme the app cached last
// time, and the system preference when there is none, then sets the page color the app falls back on until its own
// theme styles are applied. The two colors are the light and dark page backgrounds of @bolerish/tokens
// (white and neutral900); theme-boot.test.ts fails if they drift.
(function () {
  var theme = "system";
  try {
    theme = localStorage.getItem("newtab:theme-mode:cache") || "system";
  } catch {}
  var dark = theme === "dark" || (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  var root = document.documentElement;
  root.style.colorScheme = dark ? "dark" : "light";
  root.style.setProperty("--boot-background", dark ? "oklch(13.89505% 0.002948 246.256)" : "oklch(100% 0 0)");
})();
