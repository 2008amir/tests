import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const submitRemovalFeedback = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      reason: z.enum(["appearance", "accuracy", "speed", "features", "other"]),
      details: z.string().trim().max(2000),
    }),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("extension_feedback").insert(data);
    if (error) throw new Error("Your feedback could not be saved. Please try again.");
    return { success: true };
  });
