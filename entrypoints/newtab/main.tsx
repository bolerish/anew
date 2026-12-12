let observer: PerformanceObserver | undefined;
let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
let started = false;

function start() {
  if (started) return;
  started = true;
  observer?.disconnect();
  clearTimeout(fallbackTimer);
  void import("./start");
}

// Wait until the browser has painted the boot background before loading the app bundle and stylesheet.
// Starting on the first animation frame can still contend with the initial paint on slower CPUs, so observe
// the paint entry directly when supported, and keep a short timer for background tabs that do not paint yet.
if (typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes?.includes("paint")) {
  observer = new PerformanceObserver((list) => {
    if (list.getEntries().length === 0) return;
    start();
  });
  observer.observe({ type: "paint", buffered: true });
} else {
  requestAnimationFrame(() => setTimeout(start));
}
fallbackTimer = setTimeout(start, 150);

export {};
