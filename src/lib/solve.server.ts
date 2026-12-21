// Multi-provider AI engine. Each provider uses its own key, stored as a project secret.

import type { Provider, SolveInput, SolveResult } from "./quiz";

type RealProvider = Exclude<Provider, "multi">;
type Answer = { answer: string; explanation: string; confidence: string };

const PROVIDER_CONFIG: Record<
  RealProvider,
  { keyName: string; modelEnv: string; defaultModel: string }
> = {
  gemini: {
    keyName: "GEMINI_API_KEY",
    modelEnv: "GEMINI_MODEL",
    defaultModel: "gemini-3.5-flash-lite",
  },
  openai: { keyName: "OPENAI_API_KEY", modelEnv: "OPENAI_MODEL", defaultModel: "gpt-6.3-astra" },
  openrouter: {
    keyName: "OPENROUTER_API_KEY",
    modelEnv: "OPENROUTER_MODEL",
    defaultModel: "openrouter/free",
  },
  groq: {
    keyName: "GROQ_API_KEY",
    modelEnv: "GROQ_MODEL",
    defaultModel: "llama-3.3-70b-versatile",
  },
};

const COMPATIBLE_ENDPOINTS: Record<Exclude<RealProvider, "gemini">, string> = {
  openai: "https://api.openai.com/v1/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
  groq: "https://api.groq.com/openai/v1/chat/completions",
};

const FALLBACK_ORDER: RealProvider[] = ["gemini", "groq", "openrouter", "openai"];
const TIMEOUT_MS = 45_000;

const SYSTEM_PROMPT = `You are CBS Quiz Answers, an educational study assistant.

Your job is to help learners understand academic questions.
Analyse the question carefully and explain the reasoning.

Return ONLY valid JSON with these fields:
{
  "answer": "Suggested answer",
  "explanation": "Clear explanation",
  "confidence": "High, Medium, or Low"
}

For multiple-choice questions, identify the best-supported option and explain why it fits.
For multiple-choice questions, the "answer" field must be exactly one of the supplied options, copied as written (for example "B. Abuja"), with nothing added.
For essay questions, provide a structured educational response.

Do not invent facts. If the question is ambiguous, explain the uncertainty.
The learner must review and understand the suggestion.`;

// Shown to the caller as-is; never contains provider details.
class SolveError extends Error {}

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

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

export function parseAIResponse(text: string): Answer {
  const cleaned = text
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new SolveError("The AI returned an answer in an unexpected format.");
  }

  const record = asRecord(parsed);
  const answer = record["answer"];
  const explanation = record["explanation"];
  const confidence = record["confidence"];

  if (typeof answer !== "string" || typeof explanation !== "string") {
    throw new SolveError("The AI returned an answer in an unexpected format.");
  }

  return {
    answer,
    explanation,
    confidence: typeof confidence === "string" ? confidence : "Not specified",
  };
}

function settings(provider: RealProvider) {
  const config = PROVIDER_CONFIG[provider];
  const apiKey = process.env[config.keyName];
  if (!apiKey) {
    throw new SolveError(`The ${provider} API key is not configured.`);
  }
  return { apiKey, model: process.env[config.modelEnv] || config.defaultModel };
}

async function readFailure(provider: RealProvider, response: Response): Promise<never> {
  const detail = await response.text().catch(() => "");
  console.error(`${provider} request failed (${response.status}):`, detail.slice(0, 500));

  if (response.status === 429 || response.status === 503) {
    throw new SolveError(`${provider} is busy right now or over its usage limit. Try again shortly.`);
  }
  if (response.status === 400 || response.status === 401 || response.status === 403) {
    throw new SolveError(`${provider} rejected the request. Check its API key and model.`);
  }
  if (response.status === 404) {
    throw new SolveError(`${provider} does not recognise the configured model.`);
  }
  throw new SolveError(`${provider} could not generate an answer.`);
}

async function callGemini(prompt: string): Promise<Answer> {
  const { apiKey, model } = settings("gemini");

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1200,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );

  if (!response.ok) await readFailure("gemini", response);

  const data = asRecord(await response.json());
  const candidates = Array.isArray(data["candidates"]) ? data["candidates"] : [];
  const parts = asRecord(asRecord(candidates[0])["content"])["parts"];
  const text = (Array.isArray(parts) ? parts : [])
    .map((part) => {
      const value = asRecord(part)["text"];
      return typeof value === "string" ? value : "";
    })
    .join("");

  if (!text) throw new SolveError("gemini returned an empty response.");
  return parseAIResponse(text);
}

async function callCompatible(
  provider: Exclude<RealProvider, "gemini">,
  prompt: string,
): Promise<Answer> {
  const { apiKey, model } = settings(provider);

  const response = await fetch(COMPATIBLE_ENDPOINTS[provider], {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      temperature: 0.2,
      max_tokens: 1200,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) await readFailure(provider, response);

  const data = asRecord(await response.json());
  const choices = Array.isArray(data["choices"]) ? data["choices"] : [];
  const text = asRecord(asRecord(choices[0])["message"])["content"];

  if (typeof text !== "string" || !text) {
    throw new SolveError(`${provider} returned an empty response.`);
  }
  return parseAIResponse(text);
}

async function solveWith(provider: RealProvider, prompt: string): Promise<Answer> {
  try {
    return provider === "gemini" ? await callGemini(prompt) : await callCompatible(provider, prompt);
  } catch (error) {
    if (error instanceof SolveError) throw error;
    console.error(`${provider} call failed:`, error);
    throw new SolveError(`${provider} could not be reached.`);
  }
}

function message(error: unknown): string {
  return error instanceof SolveError ? error.message : "The AI could not generate an answer.";
}

export async function solveQuestion(input: SolveInput): Promise<SolveResult> {
  const prompt = buildPrompt(input);

  if (input.provider !== "multi") {
    try {
      const result = await solveWith(input.provider, prompt);
      return { success: true, ...result, provider: input.provider };
    } catch (error) {
      return { success: false, error: message(error) };
    }
  }

  // Try each provider that has a key, in order.
  const errors: string[] = [];
  for (const provider of FALLBACK_ORDER) {
    if (!process.env[PROVIDER_CONFIG[provider].keyName]) continue;
    try {
      const result = await solveWith(provider, prompt);
      return { success: true, ...result, provider };
    } catch (error) {
      errors.push(message(error));
    }
  }

  return {
    success: false,
    error: errors.length
      ? `All configured AI providers failed: ${errors.join(" | ")}`
      : "No AI provider API keys are configured.",
  };
}
