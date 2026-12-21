import { afterEach, describe, expect, it, vi } from "vitest";
import { solveQuestion, validateAnswerOptions } from "@/lib/solve.server";

const answer = (value: string) => ({ answer: value, explanation: "", confidence: "High" });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("complete answer options", () => {
  it("keeps Question 4's self-reliance option and its label together", () => {
    const correct = "B. It promotes self-reliance and involvement in planning and implementation";
    expect(validateAnswerOptions(answer(correct), [correct,
      "C. It transfers all government responsibilities to communities"])).toEqual(answer(correct));
  });

  it("does not confuse Question 28's option label A with its content T", () => {
    expect(validateAnswerOptions(answer("A. T"), ["A. T", "D. E"]).answer).toBe("A. T");
    expect(() => validateAnswerOptions(answer("T"), ["A. T", "D. E"])).toThrow();
    expect(() => validateAnswerOptions(answer("D. T"), ["A. T", "D. E"])).toThrow();
  });

  it("rejects partial, invented, and ambiguous choices instead of guessing", () => {
    expect(() => validateAnswerOptions(answer("B"), ["A. Yes", "B. No"])).toThrow();
    expect(() => validateAnswerOptions(answer("C. Maybe"), ["A. Yes", "B. No"])).toThrow();
    expect(() => validateAnswerOptions(answer("A. Yes"), ["A. Yes", "A. Yes"])).toThrow();
  });

  it("normalizes only whitespace and leaves written answers unchanged", () => {
    expect(validateAnswerOptions(answer(" B.  No\n"), ["A. Yes", "B. No"]).answer).toBe("B. No");
    expect(validateAnswerOptions(answer("A written answer"), [])).toEqual(answer("A written answer"));
  });

  it("checks the actual provider response before returning a choice", async () => {
    vi.stubEnv("GEMINI_API_KEY", "unit-test-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(answer("D. T")) }] } }],
    }), { status: 200 })));
    const result = await solveQuestion({
      question: "Which PHC component includes treatment?", options: ["A. T", "D. E"],
      type: "multiple_choice", provider: "gemini", brief: true,
    });
    expect(result.success).toBe(false);
  });
});