
const MENU_ID = "cbs-solve-quiz";
importScripts("config.js", "auth-client.js"); // defines CBS_API_URL

// Create the right-click menu.
chrome.runtime.onInstalled.addListener(details => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Solve with CBS Quiz Assistant",
      contexts: ["page", "selection"]
    });
  });

  if(details.reason === 'install') void chrome.tabs.create({url:`${CBS_SERVER_URL}/welcome`});
  void chrome.runtime.setUninstallURL(`${CBS_SERVER_URL}/goodbye`);
  console.log("CBS-quiz-answers installed.");
});

chrome.runtime.onStartup?.addListener(() => { void chrome.runtime.setUninstallURL(`${CBS_SERVER_URL}/goodbye`); });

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

async function showSignInRequired(tabId) {
  await chrome.tabs.sendMessage(tabId, {
    action: "SHOW_ANSWER_PANEL",
    result: {
      success: false,
      signInRequired: true,
      error: "Sign in to continue using",
      solverName: "CBS Quiz Answers"
    }
  });
}

// Analyze the question and request an AI answer.

// Only the newest request counts: starting a new one drops the one in progress.
let requestCount = 0;
let activeController = null;

async function solveActiveTab(tabId) {
  if (!tabId) {
    throw new Error("No active browser tab found.");
  }

  const tab = chrome.tabs.get ? await chrome.tabs.get(tabId) : null;
  if (chrome.extension?.inIncognitoContext || tab?.incognito) {
    await showError(tabId, 'CBS Quiz Answers is not available in incognito. Use a normal browser window.');
    return;
  }

  const requestId = ++requestCount;
  const isStale = () => requestId !== requestCount;

  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;

  const saved = await chrome.storage.local.get("selectedProvider");
  const provider = saved.selectedProvider || "gemini";
  const session = await CBSAuth.session();
  if (isStale()) return;
  if (!session) {
    await showSignInRequired(tabId);
    return;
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

  if (isStale()) return;

  // Show the loading panel immediately after detection.
  await chrome.tabs.sendMessage(tabId, {
    action: "SHOW_ANSWER_PANEL",
    result: {
      success: true,
      loading: true,
      question: detected.question
    }
  });

  // Request the AI answer.
  let response;
  let result;

  try {
    response = await CBSAuth.apiFetch(CBS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        question: detected.question,
        options: detected.options || [],
        type: detected.type || "unknown",
        provider,
        brief: true // The panel shows the answer only, so skip the explanation.
      }),
      signal: controller.signal
    });

    result = await response.json();
  } catch (error) {
    // A newer request replaced this one: drop it quietly.
    if (isStale() || error.name === "AbortError") return;

    throw new Error(error.message || (response
      ? "Invalid response from AI backend."
      : "Could not reach the answer service. Check your internet connection."));
  }

  if (isStale()) return;

  if (response.status === 401) {
    await showSignInRequired(tabId);
    return;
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

  let tabId;
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true
    });

    if (tab?.id) {
      tabId = tab.id;
      await solveActiveTab(tab.id);
    }
  } catch (error) {
    console.error("Keyboard shortcut error:", error.message);
    if (tabId) await showError(tabId, error.message);
  }
});

// Messages from popup and other extension scripts.
chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {

    if (message.action === 'UPDATE_PREFERENCES' || message.action === 'WEBSITE_SET_PREFERENCES') {
      if (message.action === 'WEBSITE_SET_PREFERENCES') {
        let trusted=false;try{trusted=sender.frameId===0 && new URL(sender.url||'').origin===new URL(CBS_SERVER_URL).origin && !sender.tab?.incognito;}catch{}
        if(!trusted){sendResponse({success:false});return false;}
      } else if(sender.tab) { sendResponse({success:false});return false; }
      void (async()=>{
        const preferences=message.preferences;
        if(!preferences || (preferences.theme && !['light','dark','glass'].includes(preferences.theme)) || (preferences.aiProvider && !['multi','gemini','openai','openrouter','groq'].includes(preferences.aiProvider))) throw new Error('Invalid preferences.');
        const session=await CBSAuth.session();
        if(session){const response=await CBSAuth.apiFetch(`${CBS_SERVER_URL}/api/public/account`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({...preferences.theme?{theme:preferences.theme}:{},...preferences.aiProvider?{ai_provider:preferences.aiProvider}:{}})});if(!response.ok)throw new Error('Your preferences could not be saved. Please retry.');}
        await chrome.storage.local.set({...preferences.theme?{selectedTheme:preferences.theme}:{},...preferences.aiProvider?{selectedProvider:preferences.aiProvider}:{}});
        sendResponse({success:true});
      })().catch(error=>sendResponse({success:false,error:error.message}));
      return true;
    }

    if (message.action === 'WEBSITE_GET_SESSION' || message.action === 'WEBSITE_SET_SESSION') {
      let trusted = false;
      try { trusted = sender.frameId === 0 && new URL(sender.url || '').origin === new URL(CBS_SERVER_URL).origin && !sender.tab?.incognito; } catch {}
      if (!trusted) { sendResponse({ success: false }); return false; }
      void (async () => {
        if (message.action === 'WEBSITE_SET_SESSION') {
          if (message.session === null) { await CBSAuth.client.auth.signOut({ scope: 'local' }); }
          else {
            const session = message.session;
            if (!session || typeof session.access_token !== 'string' || typeof session.refresh_token !== 'string') throw new Error('Invalid session.');
            const verified = await CBSAuth.client.auth.getUser(session.access_token);
            if (verified.error || !verified.data.user) throw new Error('Invalid session.');
            const current = await CBSAuth.session();
            if (current?.access_token === session.access_token && current?.refresh_token === session.refresh_token) { sendResponse({ success: true }); return; }
            const { error } = await CBSAuth.client.auth.setSession(session);
            if (error) throw error;
          }
          sendResponse({ success: true });
        } else {
          const session = await CBSAuth.session();
          sendResponse({ success: true, session: session ? { access_token: session.access_token, refresh_token: session.refresh_token } : null });
        }
      })().catch(() => sendResponse({ success: false }));
      return true;
    }

    if (message.action === "GET_USAGE") {
      if (sender.tab?.incognito || chrome.extension?.inIncognitoContext) {
        sendResponse({ success: false, error: 'CBS Quiz Answers is not available in incognito.' });
      } else {
        CBSAuth.usage().then(usage => sendResponse({ success: true, usage }))
          .catch(error => sendResponse({ success: false, error: error.message }));
      }
      return true;
    }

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

// Signing out also drops a shortcut/menu request that is still loading.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && Object.entries(changes).some(([key, value]) => key.endsWith("-auth-token") && !value.newValue)) {
    requestCount++;
    activeController?.abort();
  }
});
