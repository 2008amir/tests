// Runs only on the configured website. Never share account tokens with quiz sites.
(() => {
  if (window.top !== window || window.location.origin !== new URL(CBS_SERVER_URL).origin) return;
  let nonce = null;
  const send = (action, session, preferences) => {
    if (nonce) window.postMessage({ channel: 'cbs-account-bridge', direction: 'extension', nonce, action, session, preferences }, window.location.origin);
  };
  window.addEventListener('message', async event => {
    if (event.source !== window || event.origin !== window.location.origin || event.data?.channel !== 'cbs-account-bridge' || event.data?.direction !== 'website' || typeof event.data.nonce !== 'string') return;
    const action = event.data.action;
    if (!['GET_SESSION', 'SET_SESSION', 'SET_PREFERENCES'].includes(action)) return;
    nonce = event.data.nonce;
    try {
      const result = await chrome.runtime.sendMessage({ action: `WEBSITE_${action}`, ...(action === 'SET_SESSION' ? { session: event.data.session } : {}), ...(action === 'SET_PREFERENCES' ? { preferences: event.data.preferences } : {}) });
      if (action === 'GET_SESSION' && result?.success) send('SESSION', result.session);
      if(result?.success) send('PREFERENCES',null,await awaitPreferences());
    } catch { /* An extension update can invalidate the old script; reloading restores it. */ }
  });
  const awaitPreferences = async () => {const saved=await chrome.storage.local.get(['selectedTheme','selectedProvider']);return {theme:saved.selectedTheme||'light',aiProvider:saved.selectedProvider||'gemini'};};
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if(changes.selectedTheme || changes.selectedProvider) { const saved=awaitPreferences(); void saved.then(preferences=>send('PREFERENCES',null,preferences)); }
    for (const [key, value] of Object.entries(changes)) {
      if (!key.endsWith('-auth-token')) continue;
      if (!value.newValue && value.oldValue) send('SIGNED_OUT', null);
      else if (value.newValue) void chrome.runtime.sendMessage({ action: 'WEBSITE_GET_SESSION' }).then(result => { if (result?.success) send('SESSION', result.session); }).catch(() => {});
    }
  });
  window.postMessage({ channel: 'cbs-account-ready' }, window.location.origin);
})();
