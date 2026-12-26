import { createServerFn } from "@tanstack/react-start";

import { parseSolveInput } from "./quiz";
import { solveForAccount, websiteBrowser } from "./accounts.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const solveQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => {
    const parsed = parseSolveInput(data);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.input;
  })
  .handler(async ({ data, context }) => solveForAccount(context.userId, data, undefined, await websiteBrowser(context.userId)));
