import { createClient } from '@supabase/supabase-js';

const storage = {
  getItem: async key => (await chrome.storage.local.get(key))[key] ?? null,
  setItem: async (key, value) => { await chrome.storage.local.set({ [key]: value }); },
  removeItem: async key => { await chrome.storage.local.remove(key); }
};
const client = createClient(CBS_AUTH_URL, CBS_AUTH_KEY, {
  auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});
client.auth.onAuthStateChange(event => {
  if (event === 'SIGNED_OUT') void chrome.storage.local.remove(['lastResult', 'lastError']);
});
async function session() {
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return data.session;
}
async function apiFetch(url, options = {}) {
  if (chrome.extension?.inIncognitoContext) throw new Error('CBS Quiz Answers is not available in incognito. Use a normal browser window.');
  const current = await session();
  if (!current) throw new Error('Sign in to the extension before requesting answers.');
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${current.access_token}`);
  let { browserToken } = await chrome.storage.local.get('browserToken');
  if (!browserToken && !url.endsWith('/api/public/account')) {
    const registered = await apiFetch(`${CBS_SERVER_URL}/api/public/account`, { cache: 'no-store' });
    if (!registered.ok) throw new Error('Your browser allowance could not be loaded. Please try again.');
    browserToken = (await chrome.storage.local.get('browserToken')).browserToken;
    if (!browserToken) throw new Error('Publish the latest account service and reload the extension.');
  }
  if (browserToken) headers.set('X-CBS-Browser', browserToken);
  const response = await fetch(url, { ...options, headers, cache: 'no-store' });
  if (response.ok && url.endsWith('/api/public/account')) {
    const data = await response.clone().json();
    if (data.browserToken) await chrome.storage.local.set({ browserToken: data.browserToken });
  }
  if (response.status === 401) await client.auth.signOut({ scope: 'local' });
  return response;
}
async function usage() {
  const response = await apiFetch(`${CBS_SERVER_URL}/api/public/account`);
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error || 'Unable to load remaining answers.');
  return result.usage;
}
globalThis.CBSAuth = { client, session, apiFetch, usage };
