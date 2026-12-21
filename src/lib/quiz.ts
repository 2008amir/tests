// Shared, browser-safe rules for a question sent to the solver.

export const PROVIDERS = ["multi", "gemini", "openai", "openrouter", "groq"] as const;
export type Provider = (typeof PROVIDERS)[number];

export type SolveInput = {
  question: string;
  options: string[];
  type: string;
  provider: Provider;
  /** Answer only, no explanation: used by the extension's shortcut and right-click menu. */
  brief: boolean;
};

export type ParsedSolveInput = { ok: true; input: SolveInput } | { ok: false; error: string };

export type SolveResult =
  | { success: true; answer: string; explanation: string; confidence: string; provider: string }
  | { success: false; error: string };

export const MIN_QUESTION_LENGTH = 8;
export const MAX_QUESTION_LENGTH = 6000;
export const MAX_OPTIONS = 20;
export const MAX_OPTION_LENGTH = 500;

function isProvider(value: unknown): value is Provider {
  return typeof value === "string" && (PROVIDERS as readonly string[]).includes(value);
}

export function parseSolveInput(body: unknown): ParsedSolveInput {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "A valid question is required." };
  }

  const record = body as Record<string, unknown>;
  const question = record["question"];
  const options = record["options"] ?? [];
  const type = record["type"];
  const provider = record["provider"] ?? "multi";

  if (typeof question !== "string" || question.trim().length < MIN_QUESTION_LENGTH) {
    return { ok: false, error: "A valid question is required." };
  }

  if (question.length > MAX_QUESTION_LENGTH) {
    return { ok: false, error: "The question is too long." };
  }

  if (
    !Array.isArray(options) ||
    options.length > MAX_OPTIONS ||
    options.some((option) => typeof option !== "string" || option.length > MAX_OPTION_LENGTH)
  ) {
    return { ok: false, error: "Invalid answer options." };
  }

  if (!isProvider(provider)) {
    return { ok: false, error: "Unsupported AI provider." };
  }

  return {
    ok: true,
    input: {
      question: question.trim(),
      options: options as string[],
      type: typeof type === "string" && type.length <= 40 ? type : "unknown",
      provider,
      brief: record["brief"] === true,
    },
  };
}
