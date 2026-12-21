import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The extension's matcher is a plain browser script, so run its source directly.
const source = readFileSync(
  path.resolve(process.cwd(), "CBS-quiz-answers/answer-match.js"),
  "utf8",
);
const cbsMatchOption = new Function(`${source}; return cbsMatchOption;`)() as (
  answer: string,
  options: string[],
) => number;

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

  it("selects nothing when the answer fits no option or several", () => {
    expect(cbsMatchOption("Ibadan", OPTIONS)).toBe(-1);
    expect(cbsMatchOption("Either Kano or Lagos", OPTIONS)).toBe(-1);
  });

  it("keeps the letter and the text together when two options share a text", () => {
    expect(cbsMatchOption("B. Same", ["A. Same", "B. Same"])).toBe(1);
    expect(cbsMatchOption("(B) Same", ["A. Same", "B. Same"])).toBe(1);
    expect(cbsMatchOption("Same", ["A. Same", "B. Same"])).toBe(-1);
  });

  it("selects nothing when the letter and the text point to different options", () => {
    expect(cbsMatchOption("B. Kano", OPTIONS)).toBe(-1);
  });

  it("does not confuse a one-letter option text with an option letter", () => {
    const letters = ["A. T", "B. L", "C. E", "D. S"];
    expect(cbsMatchOption("A. T", letters)).toBe(0);
    expect(cbsMatchOption("C. E", letters)).toBe(2);
    expect(cbsMatchOption("E", letters)).toBe(2);
  });
});
