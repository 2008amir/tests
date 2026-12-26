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

export async function accountStats(userId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.rpc('answer_stats', { p_user_id: userId });
  if (error) throw new AccountError('Your answer allowance could not be loaded. Please try again.', 503);
  return data;
}

export async function solveForAccount(userId: string, input: SolveInput, signal?: AbortSignal) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: reservation, error } = await supabaseAdmin.rpc('reserve_answer', { p_user_id: userId });
  if (error) throw new AccountError('Your answer allowance could not be checked. Please try again.', 503);
  if (!reservation) return { success: false as const, error: 'You have used your 15 free answers today. Your allowance resets at midnight UTC.', status: 429 };
  let completed = false;
  try {
    const result = await solveQuestion(input, signal);
    if (!result.success || signal?.aborted) return result.success ? { success: false as const, error: 'This request was cancelled.', status: 499 } : result;
    const { data: finished, error: finishError } = await supabaseAdmin.rpc('finish_answer', { p_user_id: userId, p_request_id: reservation, p_success: true });
    if (finishError || !finished) throw new AccountError('The answer could not be saved. Please try again.', 503);
    completed = true;
    return { ...result, usage: await accountStats(userId) };
  } finally {
    if (!completed) await supabaseAdmin.rpc('finish_answer', { p_user_id: userId, p_request_id: reservation, p_success: false });
  }
}

export const ACCOUNT_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Cache-Control': 'no-store',
};
