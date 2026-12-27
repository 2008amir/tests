import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveProvider, solveQuestion } from "@/lib/solve.server";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe("saved AI selection fallback", () => {
  it.each(["openai", "groq", "openrouter"] as const)(
    "uses Gemini when %s is unconfigured without changing the requested selection",
    async (provider) => {
      vi.stubEnv(`${provider.toUpperCase()}_API_KEY`, "");
      vi.stubEnv("GEMINI_API_KEY", "test");
      const fetchMock = vi.fn(async () =>
        Response.json({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      answer: "B. Mars",
                      explanation: "Iron oxide.",
                      confidence: "High",
                    }),
                  },
                ],
              },
            },
          ],
        }),
      );
      vi.stubGlobal("fetch", fetchMock);
      const input = {
        provider,
        question: "Which planet is the Red Planet?",
        options: ["A. Venus", "B. Mars"],
        type: "multiple_choice",
        brief: true,
      };
      expect(await solveQuestion(input)).toMatchObject({
        success: true,
        provider: "gemini",
        answer: "B. Mars",
      });
      expect(input.provider).toBe(provider);
      expect(fetchMock.mock.calls.length).toBe(1);
    },
  );
  it("keeps a configured selected provider", () => {
    vi.stubEnv("GROQ_API_KEY", "test");
    expect(resolveProvider("groq")).toBe("groq");
  });
  it("keeps multi-provider mode", () => {
    expect(resolveProvider("multi")).toBe("multi");
  });
});
