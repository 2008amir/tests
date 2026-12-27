
// CBS-quiz-answers — Smart question detector

function cleanText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}

const CBS_SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SELECT", "OPTION", "TEXTAREA"
]);

// Elements that usually hold one whole answer choice.
const CBS_OPTION_BOX =
  'label, button, li, td, th, [role="radio"], [role="option"], [role="checkbox"], [role="button"]';

// The choices found by the last detection, with where each one sits on the page.
let cbsLastDetection = null;

// Reads the visible page as text, one line per block or answer choice, and
// remembers which piece of the page each part of the text came from.
function cbsReadPage() {
  const chunks = [];
  let text = "";

  if (!document.body) return { text, chunks };

  const blocks = new Map();

  function blockOf(element) {
    if (!element || element === document.body) return document.body;
    if (blocks.has(element)) return blocks.get(element);

    const display = getComputedStyle(element).display;
    const block = display === "inline" || display === "contents"
      ? blockOf(element.parentElement)
      : element;

    blocks.set(element, block);
    return block;
  }

  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (node.nodeType !== Node.ELEMENT_NODE) return NodeFilter.FILTER_ACCEPT;

        if (CBS_SKIP_TAGS.has(node.tagName) || node.id === "cbs-floating-panel") {
          return NodeFilter.FILTER_REJECT;
        }

        const style = getComputedStyle(node);
        return style.display === "none" || style.visibility === "hidden"
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  let lastBlock = null;
  let lastBox = null;
  let pendingBreak = false;

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.tagName === "BR" || node.tagName === "HR") pendingBreak = true;
      continue;
    }

    const value = node.nodeValue.replace(/\s+/g, " ");
    if (!value) continue;

    const parent = node.parentElement;
    const block = blockOf(parent);
    const box = parent ? parent.closest(CBS_OPTION_BOX) : null;

    if (text && (pendingBreak || block !== lastBlock || box !== lastBox)) {
      text += "\n";
    }

    pendingBreak = false;
    lastBlock = block;
    lastBox = box;

    if (value === " ") {
      text += " ";
      continue;
    }

    chunks.push({ start: text.length, node });
    text += value;
  }

  return { text, chunks };
}

function cbsNodeAt(chunks, offset) {
  let found = null;

  for (const chunk of chunks) {
    if (chunk.start > offset) break;
    found = chunk.node;
  }

  return found;
}

// A line that is an exam control, not part of the question.
const CBS_CONTROL_LINE =
  /^[^\w\n]*(?:previous|prev|next|submit exam|submit|skip|clear (?:answer|selection|response)|mark for review|flag(?: question)?|exam number\b.*|shortcuts:.*|time (?:left|remaining)\b.*)(?:[ \t]+question)?[^\w\n]*$/im;

// Finds lettered choices (A. / A) / (A)) that follow each other in order.
function cbsFindMarkers(text, pattern) {
  const candidates = [...text.matchAll(pattern)].map(match => {
    const lead = match[0].length - match[0].trimStart().length;
    const at = match.index + lead;

    return {
      letter: (match[1] || match[2]).toUpperCase(),
      at,
      end: match.index + match[0].length,
      lineStart: !text.slice(0, at).trimEnd() || /\n[^\S\n]*$/.test(text.slice(0, at))
    };
  });

  function sequenceFrom(list, startIndex) {
    const sequence = [list[startIndex]];

    for (let i = startIndex + 1; i < list.length; i++) {
      const expected = String.fromCharCode(
        sequence[sequence.length - 1].letter.charCodeAt(0) + 1
      );

      if (list[i].letter === expected) sequence.push(list[i]);
    }

    return sequence;
  }

  function best(list) {
    let chosen = [];

    list.forEach((candidate, index) => {
      if (candidate.letter !== "A") return;

      const sequence = sequenceFrom(list, index);
      const hasText = sequence.length > 1 &&
        cleanText(text.slice(sequence[0].end, sequence[1].at));

      // Prefer the longest run; among equals, the latest "A" that has its own text.
      if (
        sequence.length > chosen.length ||
        (sequence.length === chosen.length && hasText)
      ) {
        chosen = sequence;
      }
    });

    return chosen;
  }

  const onLines = best(candidates.filter(candidate => candidate.lineStart));
  return onLines.length >= 2 ? onLines : best(candidates);
}

// Splits one question's text into the question and its choices.
function cbsParseQuestion(text) {
  let markers = cbsFindMarkers(
    text,
    /(?:^|\s)(?:\(([A-F])\)|([A-F])[.)])[^\S\n]*\n?[^\S\n]*/gm
  );

  if (markers.length < 2) {
    // Lower-case labels count only at the start of a line.
    markers = cbsFindMarkers(
      text,
      /^[^\S\n]*(?:\(([a-f])\)|([a-f])[.)])[^\S\n]*\n?[^\S\n]*/gm
    );
  }

  if (markers.length < 2) {
    const control = CBS_CONTROL_LINE.exec(text);
    const body = control && cleanText(text.slice(0, control.index)).length >= 8
      ? text.slice(0, control.index)
      : text;

    return { question: cleanText(body), options: [], offsets: [] };
  }

  const options = [];
  const offsets = [];
  let singleLines = true;

  markers.forEach((marker, index) => {
    const last = index === markers.length - 1;
    let raw = text.slice(marker.end, last ? text.length : markers[index + 1].at);

    if (last) {
      const lines = raw.split("\n");
      const first = lines.findIndex(line => line.trim());

      if (first !== -1) {
        let stop = lines.length;

        for (let i = first + 1; i < lines.length; i++) {
          if (singleLines || CBS_CONTROL_LINE.test(lines[i])) {
            stop = i;
            break;
          }
        }

        raw = lines.slice(0, stop).join("\n");
      }

      // Controls written on the same line as the last choice.
      raw = raw.split(/\b(?:PREVIOUS|NEXT|SUBMIT EXAM|EXAM NUMBER|SHORTCUTS:)/)[0];
    } else if (raw.trim().includes("\n")) {
      singleLines = false;
    }

    const value = cleanText(raw);

    if (value && value.length < 480) {
      options.push(`${marker.letter}. ${value}`);
      offsets.push(marker.at);
    }
  });

  return {
    question: cleanText(text.slice(0, markers[0].at)),
    options,
    offsets
  };
}

// Picks the question the user is working on when the page shows several.
function cbsPickRun(runs, page, selectedText) {
  if (runs.length === 1) return runs[0];

  if (selectedText.length >= 8) {
    const selected = runs.find(run =>
      cleanText(page.text.slice(run.start, run.end)).includes(selectedText)
    );

    if (selected) return selected;
  }

  // The lowest heading that is at or above the middle of the screen.
  const middle = window.innerHeight / 2;
  let current = null;
  let firstBelow = null;

  for (const run of runs) {
    const element = cbsNodeAt(page.chunks, run.start)?.parentElement;
    if (!element) continue;

    const top = element.getBoundingClientRect().top;

    if (top <= middle) current = run;
    else if (!firstBelow) firstBelow = run;
  }

  return current || firstBelow || runs[0];
}

function extractActiveQuestion(page, selectedText) {
  const headings = [...page.text.matchAll(/\bQuestion\s+(\d+)\b/gi)];
  if (!headings.length) return null;

  // Headings that repeat the same number belong to one question.
  const runs = [];

  headings.forEach(match => {
    const last = runs[runs.length - 1];

    if (last && last.number === match[1]) {
      last.starts.push(match.index + match[0].length);
    } else {
      if (last) last.end = match.index;
      runs.push({
        number: match[1],
        start: match.index,
        starts: [match.index + match[0].length],
        end: page.text.length
      });
    }
  });

  const run = cbsPickRun(runs, page, selectedText);

  // Start after the heading that is followed by the choices.
  let from = run.starts[0];
  let parsed = cbsParseQuestion(page.text.slice(from, run.end));

  for (let i = 1; i < run.starts.length && parsed.options.length < 2; i++) {
    const next = cbsParseQuestion(page.text.slice(run.starts[i], run.end));

    if (next.options.length >= 2) {
      from = run.starts[i];
      parsed = next;
    }
  }

  const question = parsed.question
    .replace(/^\s*(?:of|\/)\s*\d+\b/i, "")
    .replace(/^[\s:.\-–—·|]+/, "")
    .trim();

  if (!question) return null;

  return {
    question,
    options: parsed.options,
    nodes: parsed.offsets.map(offset => cbsNodeAt(page.chunks, from + offset))
  };
}

// Pages without a "Question 1" heading: use the lettered choices on the page.
function extractByOptions(page) {
  const parsed = cbsParseQuestion(page.text);
  if (parsed.options.length < 2) return null;

  const before = page.text.slice(0, parsed.offsets[0]).split("\n")
    .map(cleanText)
    .filter(line => line.length >= 8);

  const question = before[before.length - 1];
  if (!question) return null;

  return {
    question,
    options: parsed.options,
    nodes: parsed.offsets.map(offset => cbsNodeAt(page.chunks, offset))
  };
}

function getFallbackQuestion() {
  const selectors = [
    '[class*="question"]',
    '[id*="question"]',
    '[data-question]'
  ];

  const candidates = [];

  for (const selector of selectors) {
    document.querySelectorAll(selector).forEach(element => {
      const text = cleanText(element.innerText);

      if (
        element.getBoundingClientRect().width > 0 &&
        element.getBoundingClientRect().height > 0 &&
        text.length >= 10 &&
        text.length <= 2000
      ) {
        candidates.push(text);
      }
    });
  }

  candidates.sort((a, b) => a.length - b.length);

  return candidates[0] || "";
}

function analyzePage() {
  const selectedText = cleanText(
    window.getSelection()?.toString()
  );

  const page = cbsReadPage();

  let detected =
    extractActiveQuestion(page, selectedText) ||
    extractByOptions(page);

  if (!detected && selectedText.length >= 8) {
    // The highlighted text may hold the choices too.
    const parsed = cbsParseQuestion(window.getSelection().toString());

    detected = parsed.options.length >= 2 && parsed.question.length >= 8
      ? { question: parsed.question, options: parsed.options, nodes: [] }
      : { question: selectedText, options: [], nodes: [] };
  }

  if (!detected) {
    const fallback = getFallbackQuestion();

    if (fallback) {
      detected = { question: fallback, options: [], nodes: [] };
    }
  }

  if (!detected || detected.question.length < 8) {
    cbsLastDetection = null;

    return {
      success: false,
      error: "No active question detected. Try highlighting the question."
    };
  }

  cbsLastDetection = { options: detected.options, nodes: detected.nodes };

  return {
    success: true,
    question: detected.question,
    options: detected.options,
    type: detected.options.length >= 2 ? "multiple_choice" : "unknown",
    pageTitle: document.title,
    pageUrl: location.href,
    detectedAt: new Date().toISOString()
  };
}

// CBS-quiz-answers — Choose the answer on the page

function cbsIsVisible(element) {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function cbsInPanel(element) {
  return Boolean(element.closest("#cbs-floating-panel"));
}

function cbsInputLabel(input) {
  const label =
    input.closest("label") ||
    (input.id
      ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`)
      : null);

  return cleanText((label || input.parentElement)?.innerText || "");
}

function cbsIsChoiceInput(element) {
  return Boolean(element) && element.tagName === "INPUT" &&
    ["radio", "checkbox"].includes(element.type) && !element.disabled;
}

// Same text, and the same letter whenever both sides carry one.
function cbsSameOption(text, option) {
  const part = cbsSplitOption(text);

  return Boolean(part.text) && part.text === option.text &&
    (!part.letter || !option.letter || part.letter === option.letter);
}

// Where the detected choices sit on the page: the part of the page that holds
// this question, and the element that holds only the wanted choice.
function cbsOptionPlace(options, index) {
  const detection = cbsLastDetection;

  if (
    !detection ||
    JSON.stringify(detection.options) !== JSON.stringify(options) ||
    detection.nodes.length !== options.length ||
    detection.nodes.some(node => !node || !node.isConnected)
  ) {
    return { root: document, box: null, element: null };
  }

  const nodes = detection.nodes;

  let root = nodes[0].parentElement;
  while (root && !nodes.every(node => root.contains(node))) root = root.parentElement;

  let box = null;
  let element = nodes[index].parentElement;

  while (
    element && element !== document.body &&
    !nodes.some((node, i) => i !== index && element.contains(node))
  ) {
    box = element;
    element = element.parentElement;
  }

  return { root: root || document, box, element: nodes[index].parentElement };
}

// Tick the radio button or checkbox that belongs to the option.
function cbsSelectInput(option, optionIndex, optionCount, place) {
  let target = null;

  if (place.box) {
    const own = [...place.box.querySelectorAll("input")].filter(cbsIsChoiceInput);
    const label = place.box.closest("label") || place.box.querySelector("label");

    if (own.length === 1) target = own[0];
    else if (cbsIsChoiceInput(label?.control)) target = label.control;
  }

  if (!target) {
    const inputs = [
      ...place.root.querySelectorAll('input[type="radio"], input[type="checkbox"]')
    ].filter(input => !input.disabled && !cbsInPanel(input));

    if (!inputs.length) return false;

    const byLabel = inputs.filter(input => cbsSameOption(cbsInputLabel(input), option));
    if (byLabel.length === 1) target = byLabel[0];

    if (!target && option.letter) {
      const byLetter = inputs.filter(input =>
        (input.value || "").trim().toUpperCase() === option.letter ||
        cbsSplitOption(cbsInputLabel(input)).letter === option.letter
      );

      if (byLetter.length === 1) target = byLetter[0];
    }

    // Same number of choices as options: use the position.
    if (!target && inputs.length === optionCount) {
      target = inputs[optionIndex];
    }
  }

  if (!target) return false;

  if (!target.checked) target.click();
  return true;
}

// Click the option when the page uses buttons or cards instead of inputs.
function cbsClickOptionElement(option, place) {
  if (!option.text) return false;

  const scope = place.box || place.root;
  const elements = [
    ...(scope.nodeType === Node.ELEMENT_NODE ? [scope] : []),
    ...scope.querySelectorAll(
      'button, [role="radio"], [role="option"], [role="button"], label, li, a, td, div, span, p'
    )
  ];

  let best = null;
  let matches = 0;

  for (const element of elements) {
    if (cbsInPanel(element) || !cbsIsVisible(element)) continue;

    const text = cleanText(element.innerText);
    if (!text || text.length > option.text.length + 12) continue;

    if (!cbsSameOption(text, option)) continue;

    // Prefer the innermost match; the click still reaches its parents.
    if (!best) {
      best = element;
      matches = 1;
    } else if (best.contains(element)) {
      best = element;
    } else if (!element.contains(best)) {
      matches++;
    }
  }

  // Two different places on the page show this text: do not guess.
  if (matches > 1) return false;

  // The choice was found during detection but its text is laid out differently.
  if (!best && place.box && place.element) best = place.element;

  if (!best) return false;

  best.click();
  return true;
}

function cbsIsAnswerBox(element) {
  if (!element || cbsInPanel(element) || element.disabled || element.readOnly) {
    return false;
  }

  if (element.tagName === "TEXTAREA") return true;
  if (element.isContentEditable) return true;

  return element.tagName === "INPUT" &&
    ["text", "search", ""].includes((element.getAttribute("type") || "").toLowerCase());
}

// Type the answer into the page's answer box for written questions.
let cbsTypingRevision = 0;
async function cbsFillAnswerBox(answer, humanTyping, revision) {
  let box = cbsIsAnswerBox(document.activeElement) ? document.activeElement : null;

  if (!box) {
    box = [...document.querySelectorAll("textarea")]
      .find(element => cbsIsAnswerBox(element) && cbsIsVisible(element));
  }

  if (!box) {
    const inputs = [...document.querySelectorAll("input")]
      .filter(element => cbsIsAnswerBox(element) && cbsIsVisible(element));

    if (inputs.length === 1) box = inputs[0];
  }

  if (!box) return false;

  const write = text => {
  if (box.isContentEditable) {
    box.textContent = text;
  } else {
    const prototype = box.tagName === "TEXTAREA"
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;

    // Use the native setter so pages built with frameworks notice the change.
    Object.getOwnPropertyDescriptor(prototype, "value").set.call(box, text);
  }

  box.dispatchEvent(new Event("input", { bubbles: true }));
  };
  if (humanTyping && globalThis.CBSEssayTyping) {
    const cancel = event => { if (event.isTrusted) cbsTypingRevision++; };
    box.addEventListener('input', cancel);
    box.addEventListener('keydown', cancel);
    try {
      const done = await CBSEssayTyping.type(answer, write, { level: 3, cancelled: () => revision !== cbsTypingRevision || !box.isConnected });
      if (!done) return false;
    } finally { box.removeEventListener('input', cancel); box.removeEventListener('keydown', cancel); }
  } else write(answer);
  box.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

async function applyAnswerToPage(result, revision) {
  const options = result.options || [];

  if (options.length) {
    const index = cbsMatchOption(result.answer, options);

    if (index === -1) {
      return { done: false, message: "Could not match the answer to an option on the page." };
    }

    const option = cbsSplitOption(options[index]);
    const place = cbsOptionPlace(options, index);
    const selected =
      cbsSelectInput(option, index, options.length, place) ||
      cbsClickOptionElement(option, place);

    return selected
      ? { done: true, message: `Selected on the page: ${options[index]}` }
      : { done: false, message: "Could not find this option on the page to select it." };
  }

  return (await cbsFillAnswerBox(result.answer, (result.type === 'essay' || result.type === 'unknown') && result.humanTyping !== false, revision))
    ? { done: true, message: "Answer entered in the answer box." }
    : { done: false, message: "No answer box was found on the page." };
}

// CBS-quiz-answers — Floating answer panel

CBSTheme.subscribe(theme => {
  const panel = document.getElementById("cbs-floating-panel");
  if (panel) CBSTheme.apply(panel, theme);
});

let cbsPanelDeadline;
function showFloatingPanel(result) {
  clearTimeout(cbsPanelDeadline);
  document.getElementById("cbs-floating-panel")?.remove();
  document.getElementById("cbs-panel-style")?.remove();

  const style = document.createElement("style");
  style.id = "cbs-panel-style";

  style.textContent = `
    #cbs-floating-panel {
      position: fixed;
      top: 50%;
      right: 30px;
      transform: translateY(-50%);
      width: 380px;
      max-width: calc(100vw - 30px);
      max-height: 80vh;
      overflow-y: auto;
      z-index: 2147483647;
      background: var(--cbs-card);
      color: var(--cbs-text);
      border: 1px solid var(--cbs-border);
      backdrop-filter: var(--cbs-blur);
      border-radius: 22px;
      box-shadow: 0 18px 55px color-mix(in srgb, var(--cbs-accent) 18%, transparent);
      font-family: "Segoe UI", system-ui, sans-serif;
      font-size: 14px;
    }

    #cbs-panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 15px;
      background: var(--cbs-soft);
      border-bottom: 1px solid var(--cbs-border);
      cursor: move;
      user-select: none;
      position: sticky;
      top: 0;
    }

    #cbs-panel-title {
      font-weight: bold;
      font-size: 15px;
    }

    #cbs-panel-close {
      border: 0;
      background: var(--cbs-soft);
      color: var(--cbs-text);
      width: 30px;
      height: 30px;
      border-radius: 8px;
      font-size: 20px;
      cursor: pointer;
    }

    #cbs-panel-content {
      padding: 22px;
    }

    .cbs-panel-label {
      color: var(--cbs-muted);
      font-size: 11px;
      font-weight: bold;
      text-transform: uppercase;
      margin: 8px 0;
    }

    #cbs-panel-question {
      line-height: 1.7;
      overflow-wrap: anywhere;
    }

    #cbs-panel-answer {
      background: var(--cbs-answer);
      border: 1px solid var(--cbs-answerBorder);
      padding: 14px;
      border-radius: 14px;
      font-weight: bold;
      color: var(--cbs-answerText);
      line-height: 1.6;
      overflow-wrap: anywhere;
    }

    #cbs-panel-loading {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--cbs-accent);
      padding: 12px 0;
    }

    #cbs-panel-spinner {
      width: 17px;
      height: 17px;
      border: 2px solid var(--cbs-border);
      border-top-color: var(--cbs-accent);
      border-radius: 50%;
      animation: cbs-spin .7s linear infinite;
      flex-shrink: 0;
    }

    @keyframes cbs-spin {
      to { transform: rotate(360deg); }
    }

    #cbs-panel-error {
      color: var(--cbs-error);
      line-height: 1.6;
    }

    #cbs-panel-footer {
      border-top: 1px solid var(--cbs-border);
      padding: 12px 17px;
      color: var(--cbs-muted);
      font-size: 11px;
    }
  `;

  document.documentElement.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "cbs-floating-panel";
  CBSTheme.apply(panel);

  const header = document.createElement("div");
  header.id = "cbs-panel-header";

  const title = document.createElement("div");
  title.id = "cbs-panel-title";
  title.textContent = "CBS Quiz Assistant";

  const close = document.createElement("button");
  close.id = "cbs-panel-close";
  close.type = "button";
  close.textContent = "×";
  close.title = "Close";

  const remainingCount = document.createElement('span');
  remainingCount.id = 'cbs-panel-remaining';
  remainingCount.style.cssText = 'font-size:11px;margin-left:auto;white-space:nowrap';
  remainingCount.textContent = result.signInRequired ? 'Sign in' : 'Remaining: Loading…';
  if (Number.isInteger(result.usage?.remaining)) {
    remainingCount.textContent = `Remaining: ${result.usage.remaining}`;
  } else if (!result.signInRequired && chrome.runtime.sendMessage) {
    const countTimer = setTimeout(() => { remainingCount.textContent = 'Remaining: Unavailable'; }, 9000);
    chrome.runtime.sendMessage({ action: 'GET_USAGE' }).then(data => {
      clearTimeout(countTimer);
      if (!panel.isConnected) return;
      remainingCount.textContent = data?.success && Number.isInteger(data.usage?.remaining)
        ? `Remaining: ${data.usage.remaining}` : 'Remaining: Unavailable';
      remainingCount.title = data?.error || 'Free answers left today for this account and browser';
    }).catch(() => { clearTimeout(countTimer); remainingCount.textContent = 'Remaining: Unavailable'; });
  }
  header.append(title, remainingCount, close);

  const content = document.createElement("div");
  content.id = "cbs-panel-content";

  const questionLabel = document.createElement("div");
  questionLabel.className = "cbs-panel-label";
  questionLabel.textContent = "QUESTION";

  const question = document.createElement("div");
  question.id = "cbs-panel-question";
  question.textContent = result?.question || "Preparing question...";

  const answerLabel = document.createElement("div");
  answerLabel.className = "cbs-panel-label";
  answerLabel.textContent = result?.signInRequired ? "SIGN IN REQUIRED" : "CORRECT OPTION";

  const answer = document.createElement("div");
  answer.id = "cbs-panel-answer";

  if (result?.loading) {
    // A suspended extension worker must not leave a permanent spinner on the page.
    cbsPanelDeadline = setTimeout(() => {
      if (panel.isConnected) showFloatingPanel({ success: false, question: result.question, error: 'The answer service took too long. Please try again.' });
    }, 35000);
    const loading = document.createElement("div");
    loading.id = "cbs-panel-loading";

    const spinner = document.createElement("div");
    spinner.id = "cbs-panel-spinner";

    const loadingText = document.createElement("span");
    loadingText.textContent = "Finding the correct option...";

    loading.append(spinner, loadingText);
    answer.appendChild(loading);
  } else if (!result?.success) {
    const error = document.createElement("div");
    error.id = "cbs-panel-error";
    error.textContent = result?.error || "Unable to find the answer.";
    answer.appendChild(error);
    if (result?.signInRequired) {
      const solver = document.createElement("div");
      solver.textContent = result.solverName || "CBS Quiz Answers";
      answer.appendChild(solver);
    }
  } else {
    answer.textContent = result.answer || "No answer returned.";
  }

  let autoNote = null;

  if (result?.autoSelect) {
    autoNote = document.createElement("div");
    autoNote.id = "cbs-panel-auto";
    autoNote.textContent = result.autoSelect.message;
    autoNote.style.cssText =
      "margin-top:10px;font-size:12px;line-height:1.4;color:" +
      (result.autoSelect.done ? "var(--cbs-success)" : "var(--cbs-warning)");
  }

  if (!result?.signInRequired) content.append(questionLabel, question);
  content.append(answerLabel, answer);

  if (autoNote) content.appendChild(autoNote);

  // Tell the user when the AI itself is not sure.
  if (result?.success && !result.loading && /^(low|medium)/i.test(result.confidence || "")) {
    const doubt = document.createElement("div");
    doubt.id = "cbs-panel-confidence";
    doubt.textContent = `${result.confidence} confidence — check this one yourself.`;
    doubt.style.cssText = "margin-top:8px;font-size:12px;line-height:1.4;color:var(--cbs-warning)";
    content.appendChild(doubt);
  }

  const footer = document.createElement("div");
  footer.id = "cbs-panel-footer";
  footer.textContent = "CBS Quiz Assistant";

  panel.append(header, content, footer);
  document.documentElement.appendChild(panel);

  close.addEventListener("click", () => {
    panel.remove();
    style.remove();
  });

  // Draggable panel.
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  header.addEventListener("mousedown", (event) => {
    if (event.target === close) return;

    dragging = true;

    const rect = panel.getBoundingClientRect();
    offsetX = event.clientX - rect.left;
    offsetY = event.clientY - rect.top;

    panel.style.transform = "none";
    panel.style.right = "auto";

    event.preventDefault();
  });

  function movePanel(event) {
    if (!dragging) return;

    const maxX = window.innerWidth - panel.offsetWidth;
    const maxY = window.innerHeight - panel.offsetHeight;

    panel.style.left =
      Math.max(0, Math.min(event.clientX - offsetX, maxX)) + "px";

    panel.style.top =
      Math.max(0, Math.min(event.clientY - offsetY, maxY)) + "px";
  }

  function stopDragging() {
    dragging = false;
  }

  document.addEventListener("mousemove", movePanel);
  document.addEventListener("mouseup", stopDragging);
}

chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {
        if (message.action === "SHOW_ANSWER_PANEL") {
      const result = message.result;
      const revision = ++cbsTypingRevision;
      showFloatingPanel(result);
      if (result?.success && !result.loading && result.answer) {
        void applyAnswerToPage(result, revision).then(autoSelect => {
          if (revision === cbsTypingRevision) showFloatingPanel({ ...result, autoSelect });
        }).catch(() => {
          if (revision === cbsTypingRevision) showFloatingPanel({ ...result, autoSelect: { done: false, message: 'Could not enter the answer. Please copy it from the panel.' } });
        });
      }
      sendResponse({ success: true });
      return true;
    }
    if (message.action === "ANALYZE_QUIZ") {
      cbsTypingRevision++;
      const result = analyzePage();
      chrome.storage.local.set({
        lastResult: result,
        lastError: result.success ? null : result.error
      });

      sendResponse(result);
    }

    return true;
  }
);
