
// CBS-quiz-answers — Popup controller

const questionElement = document.getElementById("question");
const optionsContainer = document.getElementById("optionsContainer");
const questionType = document.getElementById("questionType");
const answerElement = document.getElementById("answer");
const explanationElement = document.getElementById("explanation");
const confidenceElement = document.getElementById("confidence");
const statusElement = document.getElementById("status");
const errorElement = document.getElementById("error");

const analyzeBtn = document.getElementById("analyzeBtn");
const solveBtn = document.getElementById("solveBtn");
const clearBtn = document.getElementById("clearBtn");
const providerSelect = document.getElementById("provider");

let currentQuestion = null;
// Load and remember the selected AI provider
async function loadProviderPreference() {
  const saved = await chrome.storage.local.get("selectedProvider");

  providerSelect.value = saved.selectedProvider || "gemini";
}

providerSelect.addEventListener("change", async () => {
  await chrome.storage.local.set({
    selectedProvider: providerSelect.value
  });
});

function showError(message) {
  errorElement.textContent = message;
  errorElement.classList.remove("hidden");
}

function clearError() {
  errorElement.textContent = "";
  errorElement.classList.add("hidden");
}

function setStatus(message) {
  statusElement.textContent = message;
}

function renderQuestion(data) {
  if (!data || !data.success) {
    currentQuestion = null;
    questionElement.textContent =
      data?.error || "No question detected.";
    questionType.textContent = "Not detected";
    optionsContainer.innerHTML = "";
    solveBtn.disabled = true;
    return;
  }

  currentQuestion = data;

  questionElement.textContent = data.question;
  questionType.textContent = data.type.replace("_", " ");

  optionsContainer.innerHTML = "";

  (data.options || []).forEach((option, index) => {
    const element = document.createElement("div");
    element.className = "option-item";
    element.textContent = option;
    optionsContainer.appendChild(element);
  });

  solveBtn.disabled = false;
  setStatus("Question detected");
}

async function loadSavedQuestion() {
  const data = await chrome.storage.local.get([
    "lastResult",
    "lastError"
  ]);

  if (data.lastResult) {
    renderQuestion(data.lastResult);
  }

  if (data.lastError) {
    showError(data.lastError);
  }
}

async function analyzeCurrentPage() {
  clearError();
  setStatus("Analysing...");

  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });

    if (!tab?.id) {
      throw new Error("No active browser tab found.");
    }

    const result = await chrome.tabs.sendMessage(tab.id, {
      action: "ANALYZE_QUIZ"
    });

    renderQuestion(result);

    if (!result.success) {
      showError(result.error);
    }
  } catch (error) {
    showError(
      "Unable to analyse this page. Make sure it is a normal website, then reload the page and try again."
    );
    setStatus("Unavailable");
  }
}


async function generateAnswer() {
  if (!currentQuestion?.success) {
    showError("Detect a question before generating an answer.");
    return;
  }

  clearError();
  solveBtn.disabled = true;
  solveBtn.textContent = "Generating...";
  setStatus("Connecting to AI...");

  answerElement.textContent = "Generating suggested answer...";
  explanationElement.textContent = "Preparing explanation...";
  confidenceElement.textContent = "Processing";

  try {
    const response = await fetch(CBS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        question: currentQuestion.question,
        options: currentQuestion.options || [],
        type: currentQuestion.type,
        provider: providerSelect.value
      })
    });

    let result;

    try {
      result = await response.json();
    } catch {
      throw new Error("The backend returned an invalid response.");
    }

    if (!response.ok || !result.success) {
      throw new Error(
        result.error || `Backend request failed (${response.status}).`
      );
    }

    answerElement.textContent =
      result.answer || "No answer was returned.";

    explanationElement.textContent =
      result.explanation || "No explanation was returned.";

    confidenceElement.textContent =
      `${result.confidence || "Not specified"} · Provider: ${result.provider || providerSelect.value}`;

    setStatus("Complete");

  } catch (error) {
    answerElement.textContent = "Answer unavailable.";
    explanationElement.textContent =
      "The answer service could not be reached, or this AI provider is not set up yet.";

    confidenceElement.textContent = "Unavailable";

    showError(error.message);
    setStatus("AI unavailable");

  } finally {
    solveBtn.disabled = !currentQuestion?.success;
    solveBtn.textContent = "Generate Answer";
  }
}


async function clearResults() {
  currentQuestion = null;

  await chrome.storage.local.remove([
    "lastResult",
    "lastError"
  ]);

  questionElement.textContent = "No question detected yet.";
  questionType.textContent = "Not detected";
  optionsContainer.innerHTML = "";

  answerElement.textContent =
    "Your suggested answer will appear here.";

  explanationElement.textContent =
    "An explanation will appear here.";

  confidenceElement.textContent = "Awaiting AI";

  solveBtn.disabled = true;
  clearError();
  setStatus("Ready");
}

analyzeBtn.addEventListener("click", analyzeCurrentPage);
solveBtn.addEventListener("click", generateAnswer);
clearBtn.addEventListener("click", clearResults);
providerSelect.addEventListener("change", async () => {
  await chrome.storage.local.set({
    selectedProvider: providerSelect.value
  });
});

// Show the question that is on the page right now; fall back to the last saved one.
async function loadCurrentQuestion() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const result = tab?.id
      ? await chrome.tabs.sendMessage(tab.id, { action: "ANALYZE_QUIZ" })
      : null;

    if (result?.success) {
      clearError();
      renderQuestion(result);
      return;
    }
  } catch {
    // Not a page the extension can read: keep the saved question.
  }

  await loadSavedQuestion();
}

loadProviderPreference();
loadCurrentQuestion();
