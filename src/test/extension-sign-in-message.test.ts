import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

function setup(provider?: string, signedIn = false, status = 200) {
  const sendMessage = vi.fn(async (_tab: number, message: { action: string }) =>
    message.action === 'ANALYZE_QUIZ'
      ? { success: true, question: 'Which planet is red?', options: ['A. Mars'], type: 'multiple_choice' }
      : { success: true });
  const apiFetch = vi.fn(async () => ({ status, ok: status === 200, json: async () => ({ success: status === 200, answer: 'A. Mars' }) }));
  let shortcut: (command: string) => Promise<void> = async () => {};
  let menu: (info: { menuItemId: string }, tab: { id: number }) => Promise<void> = async () => {};
  runInNewContext(readFileSync('CBS-quiz-answers/background.js', 'utf8'), {
    importScripts: () => {}, AbortController, console, CBS_API_URL: 'https://example.test/solve',
    CBSAuth: { session: async () => signedIn ? {} : null, apiFetch },
    chrome: {
      runtime: { onInstalled: { addListener: () => {} }, onMessage: { addListener: () => {} } },
      contextMenus: { onClicked: { addListener: (fn: typeof menu) => { menu = fn; } } },
      commands: { onCommand: { addListener: (fn: typeof shortcut) => { shortcut = fn; } } },
      tabs: { query: async () => [{ id: 1 }], sendMessage },
      storage: { local: { get: async () => ({ selectedProvider: provider }), set: async () => {} }, onChanged: { addListener: () => {} } }
    }
  });
  return { sendMessage, apiFetch, shortcut: () => shortcut('solve-quiz'), menu: () => menu({ menuItemId: 'cbs-solve-quiz' }, { id: 1 }) };
}

describe('signed-out extension answer requests', () => {
  it.each(['shortcut', 'menu'] as const)('shows a sign-in prompt for %s without detecting or calling AI', async action => {
    const app = setup();
    await app[action]();
    expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith(1, {
      action: 'SHOW_ANSWER_PANEL', result: { success: false, signInRequired: true, error: 'Sign in to continue using', providerName: 'Google Gemini' }
    });
    expect(app.apiFetch).not.toHaveBeenCalled();
  });
  it.each([['openai', 'OpenAI'], ['openrouter', 'OpenRouter'], ['groq', 'Groq'], ['multi', 'Multi-provider']])('names the selected %s provider', async (provider, name) => {
    const app = setup(provider);
    await app.shortcut();
    expect(app.sendMessage).toHaveBeenCalledWith(1, expect.objectContaining({ result: expect.objectContaining({ providerName: name }) }));
  });
  it('shows the same prompt when the server rejects an expired session', async () => {
    const app = setup('gemini', true, 401);
    await app.shortcut();
    expect(app.sendMessage).toHaveBeenLastCalledWith(1, expect.objectContaining({ result: expect.objectContaining({ signInRequired: true, providerName: 'Google Gemini' }) }));
  });
});