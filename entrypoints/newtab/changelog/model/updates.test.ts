import { expect, test, vi } from "vitest";

import { browser } from "#imports";

import { scheduleUpdateAnnouncement, claimUpdateAnnouncement } from "../../../background/update-announcement";

test("first installation stays quiet", async () => {
  await scheduleUpdateAnnouncement("install");
  expect(await claimUpdateAnnouncement()).toBeNull();
});
test("a version update is announced only once", async () => {
  vi.spyOn(browser.runtime, "getManifest").mockReturnValue({ version: "1.2.0", manifest_version: 3, name: "Min" });
  await scheduleUpdateAnnouncement("update", "1.1.3");
  expect(await claimUpdateAnnouncement()).toBe("1.2.0");
  expect(await claimUpdateAnnouncement()).toBeNull();
  await scheduleUpdateAnnouncement("update", "1.2.0");
  expect(await claimUpdateAnnouncement()).toBeNull();
});

test("the newest release matches the package version in every language", async () => {
  const { getUpdateEntries } = await import("./updates");
  const { default: metadata } = await import("../../../../package.json");
  for (const language of ["ko", "en", "ja", "es", "zh"] as const) {
    const entries = getUpdateEntries(language);
    expect(entries[0].version).toBe(metadata.version);
    expect(entries[0].sections.map((section) => section.items.length)).toEqual([4]);
    expect(entries[1].version).toBe("1.3.8");
    expect(entries[1].sections.map((section) => section.items.length)).toEqual([2]);
    expect(entries[2].version).toBe("1.3.7");
    expect(entries[2].sections.map((section) => section.items.length)).toEqual([3, 4]);
    expect(entries[3].version).toBe("1.3.6");
    expect(entries[3].sections.map((section) => section.items.length)).toEqual([2, 2]);
    expect(entries[4].version).toBe("1.3.5");
    expect(entries[4].sections.map((section) => section.items.length)).toEqual([4]);
    expect(entries[5].version).toBe("1.3.4");
    expect(entries[5].sections.map((section) => section.items.length)).toEqual([1]);
    expect(entries[6].version).toBe("1.3.3");
    expect(entries[6].sections.map((section) => section.items.length)).toEqual([1]);
    expect(entries[7].version).toBe("1.3.2");
    expect(entries[7].sections.map((section) => section.items.length)).toEqual([2]);
    expect(entries[8].version).toBe("1.3.1");
    expect(entries[8].sections[0].items).toHaveLength(2);
    expect(entries[9].version).toBe("1.3.0");
    expect(entries[9].sections[0].items).toHaveLength(7);
  }
});

test("badges distinguish installed, latest released, and unreleased versions", async () => {
  const { getUpdateStatus } = await import("./updates");
  const pending = { version: "2.0.0" };
  const latest = { version: "1.2.1", date: "2026-11-17" };
  const older = { version: "1.2.0", date: "2026-09-15" };
  const entries = [pending, latest, older];
  expect(getUpdateStatus(latest, entries, "1.2.1")).toEqual({ current: true, latest: true });
  expect(getUpdateStatus(older, entries, "1.2.0")).toEqual({ current: true, latest: false });
  expect(getUpdateStatus(pending, entries, "2.0.0")).toEqual({ current: true, latest: false });
  expect(getUpdateStatus(latest, entries, "unknown")).toEqual({ current: false, latest: true });
  expect(getUpdateStatus(older, entries, "unknown")).toEqual({ current: false, latest: false });
});
