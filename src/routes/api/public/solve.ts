import { createFileRoute } from "@tanstack/react-router";

import { parseSolveInput } from "@/lib/quiz";
import { solveQuestion } from "@/lib/solve.server";

// Called by the CBS Quiz Answers Chrome extension, which runs on other origins.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
} as const;

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS },
  });
}

export const Route = createFileRoute("/api/public/solve")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS_HEADERS }),

      POST: async ({ request }) => {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return json({ success: false, error: "A valid question is required." }, 400);
        }

        const parsed = parseSolveInput(body);
        if (!parsed.ok) {
          return json({ success: false, error: parsed.error }, 400);
        }

        const result = await solveQuestion(parsed.input, request.signal);
        return json(result, result.success ? 200 : 502);
      },
    },
  },
});
