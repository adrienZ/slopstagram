import { expect, test } from "vite-plus/test";
import { act, screen, within } from "@testing-library/react";
import { Route } from "../../app/routes/report.tsx";
import { loadStoryFeed } from "../../app/loaders/story-feed.ts";
import { createPageRenderer } from "../render-page.ts";
import { mockJsdomPolyfillValue } from "../setup/define-property.ts";
import { shareTestRuntime } from "../setup/test-runtime.ts";
import { pageNow, seedPageDatabase } from "./seeded-pages.ts";

// The toggle lives in the page's sidebar, so it is tested through the report page.
const shared = shareTestRuntime(seedPageDatabase);
const renderer = createPageRenderer(Route, () => loadStoryFeed(shared.runtime, pageNow), "/report");

const storageKey = "slopstagram-theme";

function blockStorage(): never {
  throw new globalThis.DOMException("Blocked", "SecurityError");
}

test("theme choices persist, apply document colors, and update the trigger icon", async () => {
  const { user } = await renderer.mountRoute("/report");
  const trigger = screen.getByRole("button", { name: "Choisir le thème" });
  expect(trigger.querySelector("svg")).toHaveClass("lucide-monitor");
  await user.click(trigger);
  expect(screen.getByRole("menuitemradio", { name: "Système" })).toBeChecked();
  await user.click(screen.getByRole("menuitemradio", { name: "Sombre" }));
  expect(globalThis.localStorage.getItem(storageKey)).toBe("dark");
  expect(globalThis.document.documentElement).toHaveClass("dark");
  expect(globalThis.document.documentElement.style.colorScheme).toBe("dark");
  expect(trigger.querySelector("svg")).toHaveClass("lucide-moon");
  await user.click(trigger);
  expect(screen.getByRole("menuitemradio", { name: "Sombre" })).toBeChecked();
  await user.click(screen.getByRole("menuitemradio", { name: "Clair" }));
  expect(globalThis.document.documentElement).toHaveClass("light");
  expect(globalThis.localStorage.getItem(storageKey)).toBe("light");
  expect(trigger.querySelector("svg")).toHaveClass("lucide-sun");
  await user.click(trigger);
  await user.click(screen.getByRole("menuitemradio", { name: "Système" }));
  const preference = globalThis.matchMedia("(prefers-color-scheme: dark)");
  let prefersDark = false;
  mockJsdomPolyfillValue(preference, "matches", { get: () => prefersDark });
  act(() => {
    prefersDark = true;
    preference.dispatchEvent(new globalThis.Event("change"));
  });
  expect(globalThis.document.documentElement).toHaveClass("dark");
  expect(trigger.querySelector("svg")).toHaveClass("lucide-monitor");
  act(() => {
    prefersDark = false;
    preference.dispatchEvent(new globalThis.Event("change"));
  });
  expect(globalThis.document.documentElement).toHaveClass("light");
});

test("cross-tab storage changes update the selected theme and clearing storage restores system", async () => {
  const { user } = await renderer.mountRoute("/report");
  act(() => {
    globalThis.localStorage.setItem(storageKey, "dark");
    globalThis.window.dispatchEvent(new globalThis.StorageEvent("storage", { key: storageKey }));
  });
  expect(globalThis.document.documentElement).toHaveClass("dark");
  act(() => {
    globalThis.localStorage.setItem("unrelated", "value");
    globalThis.window.dispatchEvent(new globalThis.StorageEvent("storage", { key: "unrelated" }));
  });
  expect(globalThis.document.documentElement).toHaveClass("dark");
  act(() => {
    globalThis.localStorage.clear();
    globalThis.window.dispatchEvent(new globalThis.StorageEvent("storage", { key: null }));
  });
  await user.click(screen.getByRole("button", { name: "Choisir le thème" }));
  expect(
    within(screen.getByRole("menu")).getByRole("menuitemradio", { name: "Système" }),
  ).toBeChecked();
});

test("theme selection still works when browser storage is blocked", async () => {
  mockJsdomPolyfillValue(globalThis.Storage.prototype, "getItem", { value: blockStorage });
  mockJsdomPolyfillValue(globalThis.Storage.prototype, "setItem", { value: blockStorage });

  const { user } = await renderer.mountRoute("/report");
  act(() => {
    globalThis.window.dispatchEvent(new globalThis.StorageEvent("storage", { key: storageKey }));
  });
  await user.click(screen.getByRole("button", { name: "Choisir le thème" }));
  expect(screen.getByRole("menuitemradio", { name: "Système" })).toBeChecked();
  await user.click(screen.getByRole("menuitemradio", { name: "Sombre" }));
  expect(globalThis.document.documentElement).toHaveClass("dark");
});
