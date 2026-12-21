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
  const match = /^\s*\(?([A-F])(?:\)|[.):])\s*([\s\S]*)$/i.exec(option || "");

  if (!match) {
    return { letter: "", text: cbsNormalize(option) };
  }

  return { letter: match[1].toUpperCase(), text: cbsNormalize(match[2]) };
}

// Returns the position of the option the answer points to, or -1.
// An answer that could mean two options matches none of them.
function cbsMatchOption(answer, options) {
  if (!answer || !Array.isArray(options) || !options.length) return -1;

  const parts = options.map(cbsSplitOption);
  const normalized = cbsNormalize(answer);
  const answerPart = cbsSplitOption(answer);

  const only = test => {
    const found = [];
    parts.forEach((part, i) => {
      if (test(part, i)) found.push(i);
    });
    return found;
  };

  // 1. The answer is one whole option, letter included.
  let found = only((part, i) => normalized === cbsNormalize(options[i]));
  if (found.length) return found.length === 1 ? found[0] : -1;

  // 2. The answer has a letter and a text: both must point to the same option.
  if (answerPart.letter && answerPart.text) {
    found = only(part => part.text === answerPart.text);

    if (found.length) {
      const sameLetter = found.filter(i => parts[i].letter === answerPart.letter);
      if (sameLetter.length === 1) return sameLetter[0];

      // The options carry no letters, so only the text can decide.
      return found.length === 1 && !parts[found[0]].letter ? found[0] : -1;
    }
  }

  // 3. The answer is one option's text without its letter.
  found = only(part => Boolean(part.text) && normalized === part.text);
  if (found.length) {
    // A bare letter that is one option's text and another option's letter is unclear.
    const asLetter = only(part => part.letter.toLowerCase() === normalized);
    const clash = asLetter.some(i => i !== found[0]);
    return found.length === 1 && !clash ? found[0] : -1;
  }

  // 4. The answer names a letter: "B", "B.", "(B) ...", "Option B", "Answer: B".
  const letterMatch =
    /^(?:(?:the\s+)?(?:correct\s+)?(?:option|answer)(?:\s+is)?\s*:?\s*)?\(?([A-F])(?:\)|[.):]|$)/i
      .exec(answer.trim());

  if (letterMatch) {
    const letter = letterMatch[1].toUpperCase();
    found = only(part => part.letter === letter);
    if (found.length === 1) return found[0];
    if (found.length > 1) return -1;
  }

  // 5. The answer mentions exactly one option's text.
  found = only(part => part.text.length >= 2 && normalized.includes(part.text));

  return found.length === 1 ? found[0] : -1;
}

if (typeof module !== "undefined") {
  module.exports = { cbsMatchOption, cbsSplitOption, cbsNormalize };
}
