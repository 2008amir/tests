import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
} from "@lovable.dev/ai-gateway";

import type { SolveInput, SolveResult } from "./quiz";

const SYSTEM_PROMPT = `You are CBS Quiz Answers, an educational study assistant.

Your job is to help learners understand academic questions.
Analyse the question carefully and explain the reasoning.

For multiple-choice questions, identify the best-supported option and explain why it fits.
For essay questions, provide a structured educational response.

Do not invent facts. If the question is ambiguous, explain the uncertainty.
The learner must review and understand the suggestion.`;

function buildPrompt({ question, options, type }: SolveInput): string {
  const optionLines = options.length
    ? options.map((option, index) => `${index + 1}. ${option}`).join("\n")
    : "No options supplied.";

  return `QUESTION TYPE: ${type}

QUESTION:
${question}

ANSWER OPTIONS:
${optionLines}

Analyse this question and return the requested JSON.`;
}

export async function solveQuestion(input: SolveInput): Promise<SolveResult> {
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: SYSTEM_PROMPT,
      input: [{ role: "user", content: buildPrompt(input) }],
      text: {
        format: {
          type: "json_schema",
          name: "quiz_answer",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["answer", "explanation", "confidence"],
            properties: {
              answer: { type: "string" },
              explanation: { type: "string" },
              confidence: { type: "string", enum: ["High", "Medium", "Low"] },
            },
          },
        },
      },
    });

    let text = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") {
        text += event.delta;
      }
    }

    const parsed: unknown = JSON.parse(text);
    const record = (typeof parsed === "object" && parsed !== null ? parsed : {}) as Record<
      string,
      unknown
    >;
    const answer = record["answer"];
    const explanation = record["explanation"];
    const confidence = record["confidence"];

    if (typeof answer !== "string" || typeof explanation !== "string") {
      return { success: false, error: "The AI returned an answer in an unexpected format." };
    }

    return {
      success: true,
      answer,
      explanation,
      confidence: typeof confidence === "string" ? confidence : "Not specified",
      provider: "Lovable AI",
    };
  } catch (error) {
    console.error("Solve failed:", error instanceof GatewayError ? error.toJSON() : error);

    if (error instanceof RateLimitError) {
      return { success: false, error: "The AI is busy right now. Please try again in a moment." };
    }
    if (error instanceof PaymentRequiredError) {
      return { success: false, error: "The AI credits for this app have run out." };
    }
    return { success: false, error: "The AI could not generate an answer." };
  }
}
