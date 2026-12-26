import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getUser: vi.fn(), solve: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc: mocks.rpc, auth: { getUser: mocks.getUser } } }));
vi.mock('@/lib/solve.server', () => ({ solveQuestion: mocks.solve }));
import { requireAccount, solveForAccount } from '@/lib/accounts.server';
const input = { question: 'Which planet is red?', options: ['A. Venus', 'B. Mars'], type: 'multiple_choice', provider: 'gemini' as const, brief: true };
beforeEach(() => { vi.resetAllMocks(); });
describe('account-gated answers', () => {
  it('rejects unsigned requests before calling the answer provider', async () => {
    await expect(requireAccount(new Request('https://example.test'))).rejects.toMatchObject({ status: 401 });
    expect(mocks.solve).not.toHaveBeenCalled();
    expect(mocks.getUser).not.toHaveBeenCalled();
  });
  it('uses the verified account, never a client supplied user ID', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'verified-user' } }, error: null });
    expect(await requireAccount(new Request('https://example.test', { headers: { Authorization: 'Bearer test-token' } }))).toBe('verified-user');
  });
  it('blocks the sixteenth answer without calling AI', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    expect(await solveForAccount('user', input)).toMatchObject({ success: false, status: 429 });
    expect(mocks.solve).not.toHaveBeenCalled();
  });
  it('returns failed answers to the allowance', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 'reservation', error: null }).mockResolvedValue({ data: true, error: null });
    mocks.solve.mockResolvedValue({ success: false, error: 'Provider unavailable' });
    expect(await solveForAccount('user', input)).toMatchObject({ success: false });
    expect(mocks.rpc).toHaveBeenLastCalledWith('finish_answer', { p_user_id: 'user', p_request_id: 'reservation', p_success: false });
  });
  it('counts a successful answer exactly once and returns updated totals', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 'reservation', error: null }).mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: { remaining: 14, today: 1, total: 1 }, error: null });
    mocks.solve.mockResolvedValue({ success: true, answer: 'B. Mars', explanation: '', confidence: 'High', provider: 'gemini' });
    expect(await solveForAccount('user', input)).toMatchObject({ success: true, usage: { remaining: 14, today: 1, total: 1 } });
    expect(mocks.rpc.mock.calls.filter(call => call[0] === 'finish_answer')).toHaveLength(1);
  });
  it('does not count an answer cancelled while the provider was working', async () => {
    const controller = new AbortController();
    mocks.rpc.mockResolvedValueOnce({ data: 'reservation', error: null }).mockResolvedValue({ data: true, error: null });
    mocks.solve.mockImplementation(async () => { controller.abort(); return { success: true, answer: 'B. Mars' }; });
    expect(await solveForAccount('user', input, controller.signal)).toMatchObject({ success: false });
    expect(mocks.rpc).toHaveBeenLastCalledWith('finish_answer', { p_user_id: 'user', p_request_id: 'reservation', p_success: false });
  });
});

describe('password acceptance', () => {
  it('lets every password the server accepts be submitted from the forms', () => {
    for (const path of ['CBS-quiz-answers/popup.html', 'src/components/account-access.tsx', 'src/routes/reset-password.tsx']) {
      const limits = [...readFileSync(path, 'utf8').matchAll(/minlength="(\d+)"|minLength=\{(\d+)\}/g)]
        .map(match => Number(match[1] ?? match[2]));
      expect(limits.length, path).toBeGreaterThan(0);
      expect(Math.max(...limits), path).toBeLessThanOrEqual(6);
    }
  });
});
