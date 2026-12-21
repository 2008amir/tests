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

  // Drop a list number the AI may put in front: "4. D. E" -> "D. E".
  answer = String(answer).replace(/^\s*\d{1,2}[.)]\s+/, "");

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

  // 2b. The answer leads with a very short option's own text: "T. Treatment of ..." for option "A. T".
  const lead = /^([^\s.):]{1,3})[.):]\s/.exec(answer.trim());

  if (lead) {
    const leadText = cbsNormalize(lead[1]);
    const led = parts.map((part, i) => i).filter(i => parts[i].text === leadText);
    if (led.length === 1) return led[0];
  }

  // 3. The answer mentions exactly one option's text.
  const mentioned = parts
    .map((part, i) => ({ i, text: part.text }))
    .filter(item => item.text.length >= 2 && normalized.includes(item.text));

  if (mentioned.length === 1) return mentioned[0].i;

  return -1;
}

// Letters only, so a running timer or changing numbers on the page do not matter.
function cbsLetters(text) {
  return (text || "").toLowerCase().replace(/[^\p{L}]+/gu, "");
}

// True when the question now on the page is the one the answer was written for.
function cbsSameQuestion(answered, current) {
  if (!answered || !current) return false;
  if (cbsLetters(answered.question) !== cbsLetters(current.question)) return false;

  const before = answered.options || [];
  const now = current.options || [];

  return before.length === now.length &&
    before.every((option, i) => cbsLetters(option) === cbsLetters(now[i]));
}

if (typeof module !== "undefined") {
  module.exports = { cbsMatchOption, cbsSplitOption, cbsNormalize, cbsSameQuestion };
}
