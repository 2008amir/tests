import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

function setup(provider?: string, signedIn = false, status = 200, incognito = false) {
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
      extension: { inIncognitoContext: incognito },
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
      action: 'SHOW_ANSWER_PANEL', result: { success: false, signInRequired: true, error: 'Sign in to continue using', solverName: 'CBS Quiz Answers' }
    });
    expect(app.apiFetch).not.toHaveBeenCalled();
  });
  it.each(['openai', 'openrouter', 'groq', 'multi'])('shows the quiz solver name even when %s is selected', async provider => {
    const app = setup(provider);
    await app.shortcut();
    expect(app.sendMessage).toHaveBeenCalledWith(1, expect.objectContaining({ result: expect.objectContaining({ solverName: 'CBS Quiz Answers' }) }));
  });
  it('shows the same prompt when the server rejects an expired session', async () => {
    const app = setup('gemini', true, 401);
    await app.shortcut();
    expect(app.sendMessage).toHaveBeenLastCalledWith(1, expect.objectContaining({ result: expect.objectContaining({ signInRequired: true, solverName: 'CBS Quiz Answers' }) }));
  });
  it.each(['shortcut', 'menu'] as const)('displays a service failure instead of leaving %s loading', async action => {
    const app = setup('gemini', true);
    app.apiFetch.mockRejectedValueOnce(new Error('The answer service took too long. Please try again.'));
    await app[action]();
    expect(app.sendMessage).toHaveBeenLastCalledWith(1, expect.objectContaining({
      result: { success: false, error: 'The answer service took too long. Please try again.' }
    }));
  });
});

describe('incognito extension access', () => {
  it.each(['shortcut', 'menu'] as const)('blocks %s before asking for an answer', async action => {
    const app = setup('gemini', true, 200, true);
    await app[action]();
    expect(app.apiFetch).not.toHaveBeenCalled();
    expect(app.sendMessage).toHaveBeenCalledExactlyOnceWith(1, expect.objectContaining({ result: expect.objectContaining({ error: 'CBS Quiz Answers is not available in incognito. Use a normal browser window.' }) }));
  });
  it('does not allow Chrome to enable incognito access', () => {
    expect(JSON.parse(readFileSync('CBS-quiz-answers/manifest.json','utf8')).incognito).toBe('not_allowed');
  });
});
