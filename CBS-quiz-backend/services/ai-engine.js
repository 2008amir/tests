
// CBS-quiz-answers — Multi-provider AI engine

const PROVIDERS = {
  gemini: {
    key: "GEMINI_API_KEY",
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash"
  },
  openai: {
    key: "OPENAI_API_KEY",
    model: process.env.OPENAI_MODEL || "gpt-6.3-astra"
  },
  openrouter: {
    key: "OPENROUTER_API_KEY",
    model: process.env.OPENROUTER_MODEL || "openrouter/free"
  },
  groq: {
    key: "GROQ_API_KEY",
    model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile"
  }
};

const SYSTEM_PROMPT = `
You are CBS Quiz Answers, an educational study assistant.

Your job is to help learners understand academic questions.

Analyse the question carefully and explain the reasoning.

Return ONLY valid JSON with these fields:
{
  "answer": "Suggested answer",
  "explanation": "Clear explanation",
  "confidence": "High, Medium, or Low"
}

For multiple-choice questions, identify the best-supported option
and explain why it fits.

For essay questions, provide a structured educational response.

Do not invent facts. If the question is ambiguous, explain the uncertainty.
The learner must review and understand the suggestion.
`;

function buildPrompt({ question, options, type }) {
  return `
QUESTION TYPE: ${type || "unknown"}

QUESTION:
${question}

ANSWER OPTIONS:
${options.length
    ? options.map((option, index) =>
        `${index + 1}. ${option}`).join("\n")
    : "No options supplied."}

Analyse this question and return the requested JSON.
`;
}

function parseAIResponse(text) {
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const result = JSON.parse(cleaned);

  if (
    typeof result.answer !== "string" ||
    typeof result.explanation !== "string"
  ) {
    throw new Error("AI returned an invalid response format.");
  }

  return {
    answer: result.answer,
    explanation: result.explanation,
    confidence: result.confidence || "Not specified"
  };
}

async function callCompatibleProvider(provider, prompt) {
  const config = PROVIDERS[provider];
  const apiKey = process.env[config.key];

  if (!apiKey) {
    throw new Error(`${provider} API key is not configured.`);
  }

  const endpoints = {
    openai: "https://api.openai.com/v1/chat/completions",
    openrouter: "https://openrouter.ai/api/v1/chat/completions",
    groq: "https://api.groq.com/openai/v1/chat/completions"
  };

  const response = await fetch(endpoints[provider], {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt }
      ],
      temperature: 0.2,
      max_tokens: 1200
    }),
    signal: AbortSignal.timeout(45000)
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || `${provider} API request failed.`
    );
  }

  const text = data.choices?.[0]?.message?.content;

  if (!text) {
    throw new Error(`${provider} returned an empty response.`);
  }

  return parseAIResponse(text);
}

async function callGemini(prompt) {
  const config = PROVIDERS.gemini;
  const apiKey = process.env[config.key];

  if (!apiKey) {
    throw new Error("Gemini API key is not configured.");
  }

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${config.model}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_PROMPT }]
      },
      contents: [{
        role: "user",
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1200
      }
    }),
    signal: AbortSignal.timeout(45000)
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Gemini API request failed."
    );
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("");

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return parseAIResponse(text);
}

async function solveWithProvider(provider, prompt) {
  if (provider === "gemini") {
    return callGemini(prompt);
  }

  return callCompatibleProvider(provider, prompt);
}

async function solveQuestion({
  question,
  options = [],
  type = "unknown",
  provider = "multi"
}) {
  const prompt = buildPrompt({
    question,
    options,
    type
  });

  if (provider !== "multi") {
    const result = await solveWithProvider(provider, prompt);

    return {
      ...result,
      provider
    };
  }

  // Try configured providers in sequence.
  const fallbackOrder = [
    "gemini",
    "groq",
    "openrouter",
    "openai"
  ];

  const errors = [];

  for (const selectedProvider of fallbackOrder) {
    if (!process.env[PROVIDERS[selectedProvider].key]) {
      continue;
    }

    try {
      const result = await solveWithProvider(
        selectedProvider,
        prompt
      );

      return {
        ...result,
        provider: selectedProvider
      };
    } catch (error) {
      errors.push(`${selectedProvider}: ${error.message}`);
    }
  }

  throw new Error(
    errors.length
      ? `All configured AI providers failed: ${errors.join(" | ")}`
      : "No AI provider API keys are configured."
  );
}

module.exports = {
  solveQuestion
};
