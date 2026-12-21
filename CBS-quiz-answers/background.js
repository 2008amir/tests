
const MENU_ID = "cbs-solve-quiz";
importScripts("config.js"); // defines CBS_API_URL

// Create the right-click menu.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Solve with CBS Quiz Assistant",
      contexts: ["page", "selection"]
    });
  });

  console.log("CBS-quiz-answers installed.");
});

// Display an error in the floating panel.
async function showError(tabId, message) {
  try {
    await chrome.tabs.sendMessage(tabId, {
      action: "SHOW_ANSWER_PANEL",
      result: {
        success: false,
        error: message
      }
    });
  } catch (error) {
    console.error("Could not display error:", error.message);
  }
}

// Analyze the question and request an AI answer.

async function solveActiveTab(tabId) {
  if (!tabId) {
    throw new Error("No active browser tab found.");
  }

  // Detect the question first.
  const detected = await chrome.tabs.sendMessage(tabId, {
    action: "ANALYZE_QUIZ"
  });

  if (!detected || !detected.success) {
    await showError(
      tabId,
      detected?.error || "No question was detected."
    );
    return;
  }

  // Show the loading panel immediately after detection.
  await chrome.tabs.sendMessage(tabId, {
    action: "SHOW_ANSWER_PANEL",
    result: {
      success: true,
      loading: true,
      question: detected.question
    }
  });

  // Retrieve saved provider.
  const saved = await chrome.storage.local.get("selectedProvider");
  const provider = saved.selectedProvider || "gemini";

  // Request the AI answer.
  const response = await fetch(CBS_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      question: detected.question,
      options: detected.options || [],
      type: detected.type || "unknown",
      provider
    })
  });

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error("Invalid response from AI backend.");
  }

  if (!response.ok || !result.success) {
    throw new Error(
      result.error || "AI could not generate an answer."
    );
  }

  const completeResult = {
    ...detected,
    ...result,
    success: true,
    question: detected.question,
    options: detected.options || [],
    type: detected.type || "unknown"
  };

  await chrome.storage.local.set({
    lastResult: completeResult,
    lastError: null
  });

  // Replace loading state with the correct option.
  await chrome.tabs.sendMessage(tabId, {
    action: "SHOW_ANSWER_PANEL",
    result: completeResult
  });
}


// Right-click handler.
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return;

  try {
    await solveActiveTab(tab?.id);
  } catch (error) {
    console.error("Right-click error:", error.message);

    if (tab?.id) {
      await showError(tab.id, error.message);
    }
  }
});

// Keyboard shortcut handler.
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "solve-quiz") return;

  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });

    if (tab?.id) {
      await solveActiveTab(tab.id);
    }
  } catch (error) {
    console.error("Keyboard shortcut error:", error.message);
  }
});

// Messages from popup and other extension scripts.
chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {

    if (message.action === "GET_LAST_RESULT") {
      chrome.storage.local.get(
        ["lastResult", "lastError"],
        sendResponse
      );

      return true;
    }

    if (message.action === "CLEAR_LAST_RESULT") {
      chrome.storage.local.remove(
        ["lastResult", "lastError"],
        () => sendResponse({ success: true })
      );

      return true;
    }

    return false;
  }
);
