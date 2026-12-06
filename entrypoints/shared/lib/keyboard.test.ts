import { expect, test } from "vitest";

import { isKeyboardShortcutTarget } from "./keyboard";

test.each(["separator", "slider", "combobox", "toolbar", "menu", "dialog"])("protects %s keyboard controls", (role) => {
  const parent = document.createElement("div");
  parent.setAttribute("role", role);
  const button = document.createElement("button");
  parent.append(button);
  expect(isKeyboardShortcutTarget(button, true)).toBe(true);
});

test.each(["input", "textarea", "select"])("protects typing in %s", (tag) => {
  expect(isKeyboardShortcutTarget(document.createElement(tag), true)).toBe(true);
});

test("protects editable text unless it is switched off", () => {
  const editable = document.createElement("div");
  editable.setAttribute("contenteditable", "");
  const plain = document.createElement("div");
  plain.setAttribute("contenteditable", "false");
  expect(isKeyboardShortcutTarget(editable, true)).toBe(true);
  expect(isKeyboardShortcutTarget(plain, true)).toBe(false);
});

test("lets shortcuts through on links and buttons only when asked", () => {
  for (const element of [document.createElement("a"), document.createElement("button")]) {
    expect(isKeyboardShortcutTarget(element)).toBe(true);
    expect(isKeyboardShortcutTarget(element, true)).toBe(false);
  }
  const roleButton = document.createElement("div");
  roleButton.setAttribute("role", "button");
  expect(isKeyboardShortcutTarget(roleButton)).toBe(true);
});

test("lets shortcuts through on the page itself and on non-elements", () => {
  expect(isKeyboardShortcutTarget(document.body)).toBe(false);
  expect(isKeyboardShortcutTarget(window)).toBe(false);
  expect(isKeyboardShortcutTarget(null)).toBe(false);
});
