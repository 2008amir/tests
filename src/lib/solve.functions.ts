import { createServerFn } from "@tanstack/react-start";

import { parseSolveInput } from "./quiz";
import { solveQuestion } from "./solve.server";

export const solveQuiz = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => {
    const parsed = parseSolveInput(data);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.input;
  })
  .handler(async ({ data }) => solveQuestion(data));
