import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync(path.resolve(process.cwd(), "CBS-quiz-answers/theme.js"), "utf8");
type Theme = {
  ready: Promise<void>;
  apply: (element: HTMLElement, theme?: string) => void;
  set: (theme: string) => Promise<void>;
  subscribe: (listener: (theme: string) => void) => void;
};

function setup(saved?: string) {
  const storage = { selectedTheme: saved };
  const listeners: Array<(changes: object, area: string) => void> = [];
  const set = vi.fn(async (data: object) => Object.assign(storage, data));
  const scope: { CBSTheme?: Theme } = {};
  new Function("globalThis", "chrome", source)(scope, {
    storage: {
      local: { get: async () => storage, set },
      onChanged: { addListener: (listener: (changes: object, area: string) => void) => listeners.push(listener) },
    },
  });
  if (!scope.CBSTheme) throw new Error("Theme script failed to initialize");
  return { theme: scope.CBSTheme, storage, set, listeners };
}

describe("shared extension themes", () => {
  it("defaults to the original dark theme", async () => {
    const { theme } = setup();
    await theme.ready;
    const element = document.createElement("div");
    theme.apply(element);
    expect(element.dataset["cbsTheme"]).toBe("dark");
  });

  it("restores the saved theme and persists changes", async () => {
    const { theme, storage } = setup("light");
    await theme.ready;
    const element = document.createElement("div");
    theme.subscribe(value => theme.apply(element, value));
    expect(element.dataset["cbsTheme"]).toBe("light");
    await theme.set("glass");
    expect(storage.selectedTheme).toBe("glass");
    expect(element.dataset["cbsTheme"]).toBe("glass");
  });

  it("updates open views when another extension view changes the theme", async () => {
    const { theme, listeners } = setup();
    await theme.ready;
    const popup = document.createElement("div");
    const panel = document.createElement("div");
    theme.subscribe(value => { theme.apply(popup, value); theme.apply(panel, value); });
    listeners.forEach(listener => listener({ selectedTheme: { newValue: "light" } }, "local"));
    expect(popup.dataset["cbsTheme"]).toBe("light");
    expect(panel.dataset["cbsTheme"]).toBe("light");
  });
});