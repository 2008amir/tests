// CBS-quiz-answers — Match the AI answer to one of the detected options.

function cbsNormalize(text) {
  return (text || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^["'“”\s]+|["'“”.\s]+$/g, "")
    .trim();
}

// "B. Abuja", "(B) Abuja" or "B) Abuja" -> { letter: "B", text: "abuja" }
function cbsSplitOption(option) {
  const match = /^\s*\(?([A-D])(?:\)|[.):])\s*([\s\S]*)$/i.exec(option || "");

  if (!match) {
    return { letter: "", text: cbsNormalize(option) };
  }

  return { letter: match[1].toUpperCase(), text: cbsNormalize(match[2]) };
}

// Returns the position of the option the answer points to, or -1.
function cbsMatchOption(answer, options) {
  if (!answer || !Array.isArray(options) || !options.length) return -1;

  const parts = options.map(cbsSplitOption);
  const normalized = cbsNormalize(answer);
  const answerPart = cbsSplitOption(answer);

  // 1. The answer is the option, with or without its letter.
  let index = parts.findIndex((part, i) =>
    normalized === cbsNormalize(options[i]) ||
    (part.text && (normalized === part.text || answerPart.text === part.text))
  );
  if (index !== -1) return index;

  // 2. The answer names a letter: "B", "B.", "(B) ...", "Option B", "Answer: B".
  const letterMatch =
    /^(?:(?:the\s+)?(?:correct\s+)?(?:option|answer)(?:\s+is)?\s*:?\s*)?\(?([A-D])(?:\)|[.):]|$)/i
      .exec(answer.trim());

  if (letterMatch) {
    const letter = letterMatch[1].toUpperCase();
    index = parts.findIndex(part => part.letter === letter);
    if (index !== -1) return index;
  }

  // 3. The answer mentions exactly one option's text.
  const mentioned = parts
    .map((part, i) => ({ i, text: part.text }))
    .filter(item => item.text.length >= 2 && normalized.includes(item.text));

  if (mentioned.length === 1) return mentioned[0].i;

  return -1;
}

if (typeof module !== "undefined") {
  module.exports = { cbsMatchOption, cbsSplitOption, cbsNormalize };
}
