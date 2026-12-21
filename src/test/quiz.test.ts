import { describe, expect, it } from "vitest";

import { parseSolveInput } from "@/lib/quiz";

describe("parseSolveInput", () => {
  it("rejects a question shorter than 8 characters", () => {
    expect(parseSolveInput({ question: "  Why?  " })).toEqual({
      ok: false,
      error: "A valid question is required.",
    });
  });

  it("rejects more than 20 answer options", () => {
    const options = Array.from({ length: 21 }, (_, i) => `Option ${i}`);
    expect(parseSolveInput({ question: "What is the capital of France?", options })).toEqual({
      ok: false,
      error: "Invalid answer options.",
    });
  });

  it("rejects options that are not text", () => {
    expect(parseSolveInput({ question: "What is the capital of France?", options: [1] })).toEqual({
      ok: false,
      error: "Invalid answer options.",
    });
  });

  it("accepts a question with options and trims it", () => {
    expect(
      parseSolveInput({
        question: "  What is the capital of France?  ",
        options: ["A. Paris", "B. Rome"],
        type: "multiple_choice",
      }),
    ).toEqual({
      ok: true,
      input: {
        question: "What is the capital of France?",
        options: ["A. Paris", "B. Rome"],
        type: "multiple_choice",
        provider: "multi",
        brief: false,
      },
    });
  });

  it("asks for the answer only when the extension requests a brief reply", () => {
    const parsed = parseSolveInput({ question: "What is the capital of France?", brief: true });
    expect(parsed.ok && parsed.input.brief).toBe(true);
  });

  it("keeps a supported AI provider and rejects an unsupported one", () => {
    const question = "What is the capital of France?";
    const gemini = parseSolveInput({ question, provider: "gemini" });
    expect(gemini.ok && gemini.input.provider).toBe("gemini");
    expect(parseSolveInput({ question, provider: "lovable" })).toEqual({
      ok: false,
      error: "Unsupported AI provider.",
    });
  });
});
