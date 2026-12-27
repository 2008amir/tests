import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
function setup() {
  let handler: (msg: object, sender: object, reply: (data: unknown) => void) => boolean = () =>
    false;
  const session = vi.fn(async () => ({
    access_token: "test-access",
    refresh_token: "test-refresh",
  }));
  const getUser = vi.fn(async () => ({ data: { user: { id: "verified" } }, error: null }));
  const setSession = vi.fn(async () => ({ error: null }));
  runInNewContext(readFileSync("CBS-quiz-answers/background.js", "utf8"), {
    importScripts: () => {},
    CBS_SERVER_URL: "https://app.test",
    CBS_API_URL: "https://app.test/solve",
    CBSAuth: { session, client: { auth: { getUser, setSession } } },
    URL,
    AbortController,
    console,
    chrome: {
      runtime: {
        onInstalled: { addListener: () => {} },
        onMessage: {
          addListener: (h: typeof handler) => {
            handler = h;
          },
        },
      },
      contextMenus: { onClicked: { addListener: () => {} } },
      commands: { onCommand: { addListener: () => {} } },
      storage: { onChanged: { addListener: () => {} } },
    },
  });
  return { handler, session, getUser, setSession };
}
describe("shared account bridge", () => {
  it.each(["https://evil.test", "https://app.test.evil.test"])(
    "rejects appearance changes from %s",
    (url) => {
      const app = setup();
      const reply = vi.fn();
      app.handler(
        { action: "WEBSITE_SET_PREFERENCES", preferences: { theme: "dark" } },
        { url, frameId: 0 },
        reply,
      );
      expect(reply).toHaveBeenCalledWith({ success: false });
      expect(app.session).not.toHaveBeenCalled();
    },
  );
  it("rejects direct preference messages from a quiz page", () => {
    const app = setup();
    const reply = vi.fn();
    app.handler(
      { action: "UPDATE_PREFERENCES", preferences: { theme: "dark" } },
      { url: "https://quiz.test", tab: { id: 1 } },
      reply,
    );
    expect(reply).toHaveBeenCalledWith({ success: false });
    expect(app.session).not.toHaveBeenCalled();
  });

  it.each(["https://evil.test", "https://app.test.evil.test", "http://app.test"])(
    "never exports sessions to %s",
    (url) => {
      const app = setup();
      const reply = vi.fn();
      app.handler({ action: "WEBSITE_GET_SESSION" }, { url, frameId: 0 }, reply);
      expect(reply).toHaveBeenCalledWith({ success: false });
      expect(app.session).not.toHaveBeenCalled();
    },
  );
  it("never exports sessions to embedded frames", () => {
    const app = setup();
    const reply = vi.fn();
    app.handler(
      { action: "WEBSITE_GET_SESSION" },
      { url: "https://app.test/auth", frameId: 1 },
      reply,
    );
    expect(reply).toHaveBeenCalledWith({ success: false });
  });
  it("exports a session only to the trusted website top frame", async () => {
    const app = setup();
    const result = new Promise((resolve) =>
      app.handler(
        { action: "WEBSITE_GET_SESSION" },
        { url: "https://app.test/auth", frameId: 0 },
        resolve,
      ),
    );
    expect(await result).toMatchObject({ success: true, session: { access_token: "test-access" } });
  });
  it("verifies a website token before persisting it", async () => {
    const app = setup();
    const tokens = { access_token: "valid-access", refresh_token: "valid-refresh" };
    await new Promise((resolve) =>
      app.handler(
        { action: "WEBSITE_SET_SESSION", session: tokens },
        { url: "https://app.test/auth", frameId: 0 },
        resolve,
      ),
    );
    expect(app.getUser).toHaveBeenCalledWith("valid-access");
    expect(app.setSession).toHaveBeenCalledWith(tokens);
  });
  it("does not store unverified tokens", async () => {
    const app = setup();
    app.getUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: "Invalid" },
    } as never);
    expect(
      await new Promise((resolve) =>
        app.handler(
          {
            action: "WEBSITE_SET_SESSION",
            session: { access_token: "invalid", refresh_token: "invalid" },
          },
          { url: "https://app.test/auth", frameId: 0 },
          resolve,
        ),
      ),
    ).toEqual({ success: false });
    expect(app.setSession).not.toHaveBeenCalled();
  });
});
