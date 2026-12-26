import type { SolveInput } from './quiz';
import { solveQuestion } from './solve.server';

export class AccountError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function requireAccount(request: Request): Promise<string> {
  const header = request.headers.get('Authorization');
  if (!header?.startsWith('Bearer ')) throw new AccountError('Sign in to the extension before requesting answers.', 401);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.auth.getUser(header.slice(7));
  if (error || !data.user) throw new AccountError('Your session has expired. Please sign in again.', 401);
  return data.user.id;
}

export async function registerBrowser(userId: string, token: string | null): Promise<string> {
  if (token !== null && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) throw new AccountError('Invalid browser identifier. Please reload the extension.', 400);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.rpc('register_answer_browser', { p_user_id: userId, ...(token ? { p_browser_id: token } : {}) });
  if (error || !data) throw new AccountError('Your browser allowance could not be loaded. Please try again.', 503);
  return data;
}

export async function websiteBrowser(userId: string) {
  const { getCookie, setCookie, setResponseHeader } = await import('@tanstack/react-start/server');
  const token = await registerBrowser(userId, getCookie('cbs-browser') ?? null);
  setCookie('cbs-browser', token, { httpOnly: true, secure: true, sameSite: 'none', partitioned: true, path: '/', maxAge: 31536000 });
  setResponseHeader('Cache-Control', 'no-store');
  return token;
}

export async function accountStats(userId: string, browserId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.rpc('browser_answer_stats', { p_user_id: userId, p_browser_id: browserId });
  if (error) throw new AccountError('Your answer allowance could not be loaded. Please try again.', 503);
  return data;
}

export async function solveForAccount(userId: string, input: SolveInput, signal: AbortSignal | undefined, browserId: string, test = false) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: reservation, error } = await supabaseAdmin.rpc(test ? 'reserve_test_answer' : 'reserve_browser_answer', { p_user_id: userId, p_browser_id: browserId });
  if (error) throw new AccountError('Your answer allowance could not be checked. Please try again.', 503);
  if (!reservation) return { success: false as const, error: 'No answer credits remain. Your daily answers reset at midnight UTC. Payments are not available yet.', status: 429 };
  let completed = false;
  try {
    const result = await solveQuestion(input, signal);
    if (!result.success || signal?.aborted) return result.success ? { success: false as const, error: 'This request was cancelled.', status: 499 } : result;
    const { data: finished, error: finishError } = await supabaseAdmin.rpc('complete_member_answer', { p_user_id: userId, p_request_id: reservation, p_question: input.question, p_answer: result.answer, p_explanation: result.explanation, p_provider: result.provider, p_confidence: result.confidence });
    if (finishError || !finished) throw new AccountError('The answer could not be saved. Please try again.', 503);
    completed = true;
    return { ...result, usage: await accountStats(userId, browserId) };
  } finally {
    if (!completed) await supabaseAdmin.rpc('finish_answer', { p_user_id: userId, p_request_id: reservation, p_success: false });
  }
}

export const ACCOUNT_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CBS-Browser',
  'Cache-Control': 'no-store',
};
