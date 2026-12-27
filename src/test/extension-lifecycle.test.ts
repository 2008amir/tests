import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
function setup() {
  let installed: (details: { reason: string }) => void = () => {};
  const create = vi.fn();
  const uninstall = vi.fn();
  runInNewContext(readFileSync("CBS-quiz-answers/background.js", "utf8"), {
    importScripts: () => {},
    CBS_SERVER_URL: "https://app.test",
    console,
    chrome: {
      runtime: {
        onInstalled: {
          addListener: (fn: typeof installed) => {
            installed = fn;
          },
        },
        setUninstallURL: uninstall,
        onMessage: { addListener: () => {} },
      },
      tabs: { create },
      contextMenus: {
        removeAll: (fn: () => void) => fn(),
        create: () => {},
        onClicked: { addListener: () => {} },
      },
      commands: { onCommand: { addListener: () => {} } },
      storage: { onChanged: { addListener: () => {} } },
    },
  });
  return { installed, create, uninstall };
}
describe("extension welcome and goodbye", () => {
  it("opens welcome only on first installation and registers goodbye", () => {
    const app = setup();
    app.installed({ reason: "install" });
    expect(app.create).toHaveBeenCalledWith({ url: "https://app.test/welcome" });
    expect(app.uninstall).toHaveBeenCalledWith("https://app.test/goodbye");
  });
  it("does not interrupt users with welcome on update", () => {
    const app = setup();
    app.installed({ reason: "update" });
    expect(app.create).not.toHaveBeenCalled();
    expect(app.uninstall).toHaveBeenCalledWith("https://app.test/goodbye");
  });
});
