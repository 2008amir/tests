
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
const themeSelect = document.getElementById("theme");

CBSTheme.subscribe(theme => {
  CBSTheme.apply(document.body, theme);
  themeSelect.value = theme;
});
themeSelect.addEventListener("change", () => { void CBSTheme.set(themeSelect.value).catch(error=>showError(error.message)); });

let currentQuestion = null;
let signedIn = false;
let remaining = 0;
let answerController = null;
let usageRequest = 0;
let accountId = null;
// Load and remember the selected AI provider
async function loadProviderPreference() {
  const saved = await chrome.storage.local.get("selectedProvider");

  providerSelect.value = saved.selectedProvider || "gemini";
}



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

  solveBtn.disabled = !signedIn || remaining <= 0;
  setStatus(signedIn ? "Ready" : "Sign in");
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
  if (!signedIn) { showError("Sign in before requesting answers."); return; }
  if (remaining <= 0) { showError("You have used your 15 free answers today. Resets at midnight UTC."); return; }
  if (!currentQuestion?.success) {
    showError("Detect a question before generating an answer.");
    return;
  }

  clearError();
  answerController?.abort();
  answerController = new AbortController();
  const controller = answerController;
  solveBtn.disabled = true;
  solveBtn.textContent = "Generating...";
  setStatus("Connecting to AI...");

  answerElement.textContent = "Generating suggested answer...";
  explanationElement.textContent = "Preparing explanation...";
  confidenceElement.textContent = "Processing";

  let receivedUsage = false;
  try {
    const response = await CBSAuth.apiFetch(CBS_API_URL, {
      signal: controller.signal,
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

    if (!signedIn || controller.signal.aborted) return;
    answerElement.textContent =
      result.answer || "No answer was returned.";

    explanationElement.textContent =
      result.explanation || "No explanation was returned.";

    confidenceElement.textContent =
      `${result.confidence || "Not specified"} · Provider: ${result.provider || providerSelect.value}`;

    if (result.usage) {
      renderUsage(result.usage);
      receivedUsage = true;
      document.getElementById("usageMessage").textContent = "Answer counts are up to date.";
    }
    setStatus("Complete");

  } catch (error) {
    if (controller.signal.aborted || error.name === "AbortError" || !signedIn) return;
    answerElement.textContent = "Answer unavailable.";
    explanationElement.textContent =
      "The answer service could not be reached, or this AI provider is not set up yet.";

    confidenceElement.textContent = "Unavailable";

    showError(error.message);
    setStatus("AI unavailable");

  } finally {
    if (controller !== answerController) return;
    solveBtn.disabled = !signedIn || remaining <= 0 || !currentQuestion?.success;
    solveBtn.textContent = "Generate Answer";
    // Counts returned with the answer are authoritative; a refresh must not hold the button.
    if (!receivedUsage) void refreshUsage().catch(() => {});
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
  const result=await chrome.runtime.sendMessage({action:'UPDATE_PREFERENCES',preferences:{aiProvider:providerSelect.value}});
  if(!result?.success) {showError(result?.error||'Your AI selection could not be saved.');await loadProviderPreference();}
});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local' && changes.selectedProvider) providerSelect.value=changes.selectedProvider.newValue||'gemini';});

// Show the question that is on the page now; the saved one may be from an earlier question.
async function loadCurrentQuestion() {
  await analyzeCurrentPage();

  if (!currentQuestion) {
    clearError();
    setStatus("Ready");
    await loadSavedQuestion();
  }
}

loadProviderPreference();


const authSection = document.getElementById("authSection");
const signedInSection = document.getElementById("signedInSection");
const authForm = document.getElementById("authForm");
const authMessage = document.getElementById("authMessage");
const authTitle = document.getElementById("authTitle");
const authSubmit = document.getElementById("authSubmit");
const emailInput = document.getElementById("authEmail");
const passwordInput = document.getElementById("authPassword");
let authMode = "login";

function showAuthMode(mode) {
  authMode = mode;
  clearError();
  authMessage.textContent = "";
  document.getElementById("authChoices").classList.add("hidden");
  authForm.classList.remove("hidden");
  authTitle.textContent = mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Login";
  authSubmit.textContent = mode === "signup" ? "Sign up" : mode === "forgot" ? "Send reset link" : "Login";
  document.getElementById("passwordField").classList.toggle("hidden", mode === "forgot");
  passwordInput.required = mode !== "forgot";
  passwordInput.autocomplete = mode === "signup" ? "new-password" : "current-password";
  document.getElementById("authSwitch").textContent = mode === "login" ? "Sign up" : "Login";
  document.getElementById("forgotPassword").classList.toggle("hidden", mode !== "login");
}
function openWebsiteAccount() {
  chrome.tabs.create({ url: `${CBS_SERVER_URL}/auth?mode=signup` });
}
document.getElementById("loginChoice").addEventListener("click", openWebsiteAccount);
document.getElementById("signupChoice").addEventListener("click", openWebsiteAccount);
document.getElementById("authSwitch").addEventListener("click", openWebsiteAccount);
document.getElementById("togglePassword").addEventListener("click", event => {
  const visible = passwordInput.type === "password";
  passwordInput.type = visible ? "text" : "password";
  event.currentTarget.setAttribute("aria-label", visible ? "Hide password" : "Show password");
  event.currentTarget.setAttribute("aria-pressed", String(visible));
});
document.getElementById("forgotPassword").addEventListener("click", () => showAuthMode("forgot"));
document.getElementById("authBack").addEventListener("click", () => {
  authForm.classList.add("hidden");
  document.getElementById("authChoices").classList.remove("hidden");
  authTitle.textContent = "Welcome to CBS Quiz Answers";
  authMessage.textContent = "";
});
authForm.addEventListener("submit", async event => {
  event.preventDefault();
  authSubmit.disabled = true;
  clearError();
  try {
    const credentials = { email: emailInput.value.trim(), password: passwordInput.value };
    if (authMode === "forgot") {
      const { error } = await CBSAuth.client.auth.resetPasswordForEmail(credentials.email, { redirectTo: `${CBS_SERVER_URL}/reset-password` });
      if (error) throw error;
      authMessage.textContent = "If an account exists for this email, you will receive a password reset link. Open it to choose a new password, then log in here.";
    } else if (authMode === "signup") {
      const { data, error } = await CBSAuth.client.auth.signUp({ ...credentials, options: { emailRedirectTo: CBS_SERVER_URL } });
      if (error) throw error;
      passwordInput.value = "";
      if (!data.session) authMessage.textContent = "Check your email to confirm your account, then return here and log in.";
      else await initializeAccount();
    } else {
      const { error } = await CBSAuth.client.auth.signInWithPassword(credentials);
      if (error) throw error;
      passwordInput.value = "";
      await initializeAccount();
    }
  } catch (error) { showError(error.message || "Unable to sign in. Please try again."); }
  finally { authSubmit.disabled = false; }
});
function renderUsage(usage) {
  if (!usage || ![usage.remaining, usage.today, usage.total].every(value => Number.isInteger(value) && value >= 0)) {
    throw new Error("Unable to load answer counts. Please try again.");
  }
  remaining = usage.remaining;
  document.getElementById("remainingAnswers").textContent = remaining;
  document.getElementById("answersToday").textContent = usage.today;
  document.getElementById("answersTotal").textContent = usage.total;
  solveBtn.disabled = !signedIn || remaining <= 0 || !currentQuestion?.success;
}
async function refreshUsage() {
  if (!signedIn) return;
  const requestId = ++usageRequest;
  const message = document.getElementById("usageMessage");
  const button = document.getElementById("refreshUsageBtn");
  button.disabled = true;
  message.textContent = "Loading answer counts...";
  try {
    const response = await CBSAuth.apiFetch(`${CBS_SERVER_URL}/api/public/account`, { cache: "no-store" });
    if (response.status === 404) throw new Error("Answer counts are not available on the published site yet. The site owner needs to publish the latest update.");
    const result = await response.json().catch(() => { throw new Error("Unable to load answer counts. Please try again."); });
    if (!response.ok || !result.success) throw new Error(result.error || "Unable to load answer counts.");
    if (!signedIn || requestId !== usageRequest) return;
    renderUsage(result.usage);
    message.textContent = "Answer counts are up to date.";
  } catch (error) {
    if (requestId !== usageRequest || !signedIn) return;
    remaining = 0;
    solveBtn.disabled = true;
    for (const id of ["remainingAnswers", "answersToday", "answersTotal"]) document.getElementById(id).textContent = "Retry";
    message.textContent = error.message || "Unable to load answer counts. Please try again.";
    throw error;
  } finally {
    if (requestId === usageRequest) button.disabled = false;
  }
}
document.getElementById("refreshUsageBtn").addEventListener("click", () => {
  clearError();
  void refreshUsage().catch(error => showError(error.message));
});
async function initializeAccount() {
  try {
    if (chrome.extension?.inIncognitoContext) {
      signedIn = false; remaining = 0; solveBtn.disabled = true; analyzeBtn.disabled = true;
      showError('CBS Quiz Answers is not available in incognito. Use a normal browser window.');
      return;
    }
    const session = await CBSAuth.session();
    if (accountId !== (session?.user.id ?? null)) {
      usageRequest++;
      accountId = session?.user.id ?? null;
      answerController?.abort();
      remaining = 0;
      solveBtn.disabled = true;
      for (const id of ['remainingAnswers', 'answersToday', 'answersTotal']) document.getElementById(id).textContent = 'Loading...';
    }
    if (!session) answerController?.abort();
    signedIn = !!session;
    authSection.classList.toggle("hidden", signedIn);
    signedInSection.classList.toggle("hidden", !signedIn);
    document.getElementById("signOutBtn").classList.toggle("hidden", !signedIn);
    setStatus(signedIn ? "Ready" : "Sign in");
    if (signedIn) {
      document.getElementById("accountEmail").textContent = session.user.email || "";
      await Promise.all([
        refreshUsage().catch(error => showError(error.message)),
        loadCurrentQuestion()
      ]);
    } else { remaining = 0; solveBtn.disabled = true; }
  } catch (error) { showError(error.message); }
}
document.getElementById("signOutBtn").addEventListener("click", async () => {
  answerController?.abort();
  const { error } = await CBSAuth.client.auth.signOut({ scope: "local" });
  if (error) { showError(error.message); return; }
  await clearResults();
  authForm.reset();
  authForm.classList.add("hidden");
  document.getElementById("authChoices").classList.remove("hidden");
  authTitle.textContent = "Welcome to CBS Quiz Answers";
  authMessage.textContent = "";
  await initializeAccount();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.lastResult && signedIn) void refreshUsage().catch(error => showError(error.message));
  if (area === "local" && Object.keys(changes).some(key => key.endsWith("-auth-token"))) void initializeAccount();
});

initializeAccount();

window.addEventListener("focus", () => { if (signedIn) void refreshUsage().catch(error => showError(error.message)); });
