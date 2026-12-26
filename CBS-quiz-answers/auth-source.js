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
  const current = await session();
  if (!current) throw new Error('Sign in to the extension before requesting answers.');
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${current.access_token}`);
  const response = await fetch(url, { ...options, headers });
  if (response.status === 401) await client.auth.signOut({ scope: 'local' });
  return response;
}
globalThis.CBSAuth = { client, session, apiFetch };
