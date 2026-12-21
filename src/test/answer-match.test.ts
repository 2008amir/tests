import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The extension's matcher is a plain browser script, so run its source directly.
const source = readFileSync(
  path.resolve(process.cwd(), "CBS-quiz-answers/answer-match.js"),
  "utf8",
);
type Detected = { question: string; options: string[] };
const { cbsMatchOption, cbsSameQuestion } = new Function(
  `${source}; return { cbsMatchOption, cbsSameQuestion };`,
)() as {
  cbsMatchOption: (answer: string, options: string[]) => number;
  cbsSameQuestion: (answered: Detected, current: Detected | null) => boolean;
};

const OPTIONS = ["A. Kano", "B. Abuja", "C. Lagos", "D. Kaduna"];

describe("cbsMatchOption", () => {
  it("picks the option the answer copies exactly", () => {
    expect(cbsMatchOption("B. Abuja", OPTIONS)).toBe(1);
  });

  it("picks the option from its letter alone", () => {
    expect(cbsMatchOption("C", OPTIONS)).toBe(2);
    expect(cbsMatchOption("Option D", OPTIONS)).toBe(3);
    expect(cbsMatchOption("(A) Kano", OPTIONS)).toBe(0);
  });

  it("picks the option from its text alone", () => {
    expect(cbsMatchOption("Abuja", OPTIONS)).toBe(1);
    expect(cbsMatchOption("The capital is Lagos.", OPTIONS)).toBe(2);
  });

  it("does not treat a sentence starting with A as option A", () => {
    expect(cbsMatchOption("A city in the north called Kaduna", OPTIONS)).toBe(3);
  });

  it("picks the option when the answer has a list number in front", () => {
    expect(cbsMatchOption("4. D. E", ["A. T", "B. M", "C. N", "D. E"])).toBe(3);
  });

  it("picks a one-letter option when the answer leads with that letter", () => {
    expect(
      cbsMatchOption("T. Treatment of common diseases", ["A. N", "B. E", "C. M", "D. T"]),
    ).toBe(3);
  });

  it("selects nothing when the answer fits no option or several", () => {
    expect(cbsMatchOption("Ibadan", OPTIONS)).toBe(-1);
    expect(cbsMatchOption("Either Kano or Lagos", OPTIONS)).toBe(-1);
  });
});

describe("cbsSameQuestion", () => {
  const answered = { question: "What is the capital of Nigeria?", options: OPTIONS };

  it("accepts the same question still on the page", () => {
    expect(
      cbsSameQuestion(answered, {
        question: "What is the capital of Nigeria? 12:04",
        options: OPTIONS,
      }),
    ).toBe(true);
  });

  it("rejects an answer written for a question the page has moved on from", () => {
    expect(
      cbsSameQuestion(answered, {
        question: "Why does PHC emphasize community participation?",
        options: ["A. One", "B. Two", "C. Three", "D. Four"],
      }),
    ).toBe(false);
    expect(cbsSameQuestion(answered, null)).toBe(false);
  });
});
