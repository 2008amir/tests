
// CBS-quiz-answers — Smart question detector

function cleanText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}

function getPageText() {
  return cleanText(document.body?.innerText || "");
}

// Recognize answer labels such as (A), A), and A.
function extractOptions(text) {
  const marker = /(?:^|\s)(?:\(([A-D])\)|([A-D])[.)])\s*/gi;
  const matches = [...text.matchAll(marker)];
  const options = [];

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const letter = (match[1] || match[2]).toUpperCase();

    const start = match.index + match[0].length;
    const end = i + 1 < matches.length
      ? matches[i + 1].index
      : text.length;

    const value = cleanText(text.slice(start, end));

    if (value && value.length < 500) {
     options.push(`${letter}. ${value.replace(/^(?:\([A-D]\)|[A-D][.)])\s*/i, "").trim()}`);
    }
  }

  return options;
}

function extractActiveQuestion() {
  const pageText = getPageText();

  // Find the active question heading.
  const heading = /\bQuestion\s+\d+\b/i;
  const headingMatch = heading.exec(pageText);

  if (!headingMatch) {
    return null;
  }

  let content = pageText.slice(
    headingMatch.index + headingMatch[0].length
  );

  // Remove navigation and exam controls after the question.
  content = content.split(
    /\b(?:PREVIOUS|NEXT|SUBMIT EXAM|EXAM NUMBER|SHORTCUTS:)\b/i
  )[0];

  const options = extractOptions(content);

  // Remove the answer choices from the question text.
  const firstOption = /(?:^|\s)(?:\([A-D]\)|[A-D][.)])\s*/i;
  const optionMatch = firstOption.exec(content);

  const question = cleanText(
    optionMatch
      ? content.slice(0, optionMatch.index)
      : content
  );

  if (!question) return null;

  return {
    question,
    options,
    type: options.length >= 2
      ? "multiple_choice"
      : "unknown"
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

  let detected = extractActiveQuestion();

  if (!detected && selectedText.length >= 8) {
    detected = {
      question: selectedText,
      options: [],
      type: "unknown"
    };
  }

  if (!detected) {
    const fallback = getFallbackQuestion();

    if (fallback) {
      detected = {
        question: fallback,
        options: [],
        type: "unknown"
      };
    }
  }

  if (!detected || detected.question.length < 8) {
    return {
      success: false,
      error: "No active question detected. Try highlighting the question."
    };
  }

  return {
    success: true,
    question: detected.question,
    options: detected.options,
    type: detected.type,
    pageTitle: document.title,
    pageUrl: location.href,
    detectedAt: new Date().toISOString()
  };
}
// CBS-quiz-answers — Floating answer panel


function showFloatingPanel(result) {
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
      background: #111827;
      color: #f9fafb;
      border: 1px solid #374151;
      border-radius: 15px;
      box-shadow: 0 15px 50px rgba(0,0,0,.45);
      font-family: Arial, sans-serif;
      font-size: 14px;
    }

    #cbs-panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 15px;
      background: #1f2937;
      border-bottom: 1px solid #374151;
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
      background: #374151;
      color: white;
      width: 30px;
      height: 30px;
      border-radius: 8px;
      font-size: 20px;
      cursor: pointer;
    }

    #cbs-panel-content {
      padding: 17px;
    }

    .cbs-panel-label {
      color: #9ca3af;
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
      background: #172554;
      border: 1px solid #2563eb;
      padding: 14px;
      border-radius: 9px;
      font-weight: bold;
      color: #bfdbfe;
      line-height: 1.6;
      overflow-wrap: anywhere;
    }

    #cbs-panel-loading {
      display: flex;
      align-items: center;
      gap: 10px;
      color: #93c5fd;
      padding: 12px 0;
    }

    #cbs-panel-spinner {
      width: 17px;
      height: 17px;
      border: 2px solid #374151;
      border-top-color: #60a5fa;
      border-radius: 50%;
      animation: cbs-spin .7s linear infinite;
      flex-shrink: 0;
    }

    @keyframes cbs-spin {
      to { transform: rotate(360deg); }
    }

    #cbs-panel-error {
      color: #fca5a5;
      line-height: 1.6;
    }

    #cbs-panel-footer {
      border-top: 1px solid #374151;
      padding: 12px 17px;
      color: #9ca3af;
      font-size: 11px;
    }
  `;

  document.documentElement.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "cbs-floating-panel";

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

  header.append(title, close);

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
  answerLabel.textContent = "CORRECT OPTION";

  const answer = document.createElement("div");
  answer.id = "cbs-panel-answer";

  if (result?.loading) {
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
  } else {
    answer.textContent = result.answer || "No answer returned.";
  }

  content.append(
    questionLabel,
    question,
    answerLabel,
    answer
  );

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
      showFloatingPanel(message.result);
      sendResponse({ success: true });
      return true;
    }
    if (message.action === "ANALYZE_QUIZ") {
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
