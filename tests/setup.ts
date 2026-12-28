import { cleanup, configure } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { createLocks } from "./locks";
// `findBy*` and `waitFor` give up after 1s by default, which a loaded machine can exceed.
configure({ asyncUtilTimeout: 5_000 });
// The fake browser stubs fontSettings with functions that throw. Tests run
// without it, like Firefox.
Reflect.deleteProperty(fakeBrowser, "fontSettings");
beforeEach(() => {
  fakeBrowser.reset();
  // Like Chrome: no built-in data consent, so the granted permissions carry no `data_collection` list.
  vi.spyOn(fakeBrowser.permissions, "getAll").mockImplementation(async () => ({ origins: [], permissions: [] }));
  Object.defineProperty(navigator, "locks", { configurable: true, value: createLocks() });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn<() => void>(),
      removeEventListener: vi.fn<() => void>(),
    })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
