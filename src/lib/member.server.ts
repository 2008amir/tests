import { getCookie, setCookie, deleteCookie, setResponseHeader } from '@tanstack/react-start/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { accountStats, websiteBrowser, solveForAccount } from './accounts.server';
import { readUsage, usageRange } from './membership';
import { solveQuestion } from './solve.server';
import type { SolveInput } from './quiz';
const cookieOptions = { httpOnly: true, secure: true, sameSite: 'none' as const, partitioned: true, path: '/', maxAge: 31536000 };
export async function captureReferral(code: string) {
  setResponseHeader('Cache-Control', 'no-store');
  if (code) setCookie('cbs-referral', code.toLowerCase(), { ...cookieOptions, maxAge: 2592000 });
  return { success: true };
}
async function claimReferral(userId: string) {
  const code = getCookie('cbs-referral');
  if (!code) return;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error } = await supabaseAdmin.rpc('claim_member_referral', { p_user_id: userId, p_code: code });
  if (error) { console.error('Referral attribution failed:', error.code, error.message); throw new Error('Your referral could not be saved. Please retry.'); }
  deleteCookie('cbs-referral', cookieOptions);
}
export async function memberSnapshot(userId: string, client: SupabaseClient<Database>) {
  setResponseHeader('Cache-Control', 'no-store');
  await claimReferral(userId);
  const browserId = await websiteBrowser(userId);
  const [profile, stats, subscription, grants] = await Promise.all([
    client.from('profiles').select('id,display_name,theme,human_typing,referral_code,ai_provider').eq('id', userId).single(),
    accountStats(userId, browserId),
    client.from('member_subscriptions').select('id,plan,interval,starts_at,ends_at,expires_at,status').eq('user_id', userId).eq('status', 'active').gt('expires_at', new Date().toISOString()).order('starts_at', { ascending: false }).limit(1).maybeSingle(),
    client.from('answer_credit_grants').select('id,source,credits,starts_at,expires_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(20),
  ]);
  if (profile.error || subscription.error || grants.error) throw new Error('Your account could not be loaded. Please retry.');
  return { profile: profile.data, stats: readUsage(stats), subscription: subscription.data, grants: grants.data };
}
export async function memberHistory(userId: string, client: SupabaseClient<Database>, page: number) {
  setResponseHeader('Cache-Control', 'no-store');
  const { data, error } = await client.from('answer_requests').select('id,created_at,question,answer,explanation,confidence,provider,credit_source').eq('user_id', userId).eq('completed', true).not('question','is',null).order('created_at', { ascending: false }).order('id', { ascending: false }).range(page * 20, page * 20 + 19);
  if (error) throw new Error('Your answer history could not be loaded. Please retry.');
  return data;
}
export async function memberChart(userId: string, client: SupabaseClient<Database>, offset: number) {
  const { start, end } = usageRange(offset);
  const { data, error } = await client.rpc('member_usage_chart', { p_user_id: userId, p_start: start, p_end: end });
  if (error) throw new Error('Your usage chart could not be loaded. Please retry.');
  return { start, end, days: data };
}
export async function memberReferrals(userId: string, page: number) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error, count } = await supabaseAdmin.from('member_referrals').select('referred_user_id,created_at,rewarded_at', { count: 'exact' }).eq('referrer_id', userId).order('created_at', { ascending: false }).order('referred_user_id', { ascending: false }).range(page * 20, page * 20 + 19);
  if (error) throw new Error('Your referrals could not be loaded.');
  const ids = data.map(r => r.referred_user_id);
  const names = ids.length ? await supabaseAdmin.from('profiles').select('id,display_name').in('id', ids) : { data: [], error: null };
  if (names.error) throw new Error('Your referral names could not be loaded.');
  return { total: count ?? 0, referrals: data.map(r => ({ createdAt: r.created_at, rewardedAt: r.rewarded_at, name: names.data?.find(p => p.id === r.referred_user_id)?.display_name ?? 'Learner' })) };
}
async function visitorId() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const cookie = getCookie('cbs-visitor');
  if (cookie && /^[a-f0-9-]{36}$/i.test(cookie)) {
    const { data, error } = await supabaseAdmin.from('visitor_trials').select('id').eq('id', cookie).maybeSingle();
    if (error) throw new Error('Your free tests could not be loaded.');
    if (data) return data.id;
  }
  const { data, error } = await supabaseAdmin.from('visitor_trials').insert({}).select('id').single();
  if (error) throw new Error('Your free tests could not be loaded.');
  setCookie('cbs-visitor', data.id, cookieOptions);
  return data.id;
}
export async function visitorStats() {
  setResponseHeader('Cache-Control', 'no-store');
  const id = await visitorId();
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { count, error } = await supabaseAdmin.from('visitor_trial_requests').select('id', { count: 'exact', head: true }).eq('visitor_id', id).or(`completed.eq.true,created_at.gt.${new Date(Date.now() - 120000).toISOString()}`);
  if (error) throw new Error('Your free tests could not be loaded.');
  return { remaining: Math.max(0, 2 - (count ?? 0)) };
}
export async function solveVisitor(input: SolveInput) {
  const id = await visitorId();
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: reservation, error } = await supabaseAdmin.rpc('reserve_visitor_test', { p_visitor_id: id });
  if (error) throw new Error('Your free tests could not be checked.');
  if (!reservation) return { success: false as const, error: 'Login to continue using CBS Quiz Answers.', signInRequired: true };
  let completed = false;
  try {
    const result = await solveQuestion(input);
    if (!result.success) return result;
    const { error: finished } = await supabaseAdmin.from('visitor_trial_requests').update({ completed: true }).eq('id', reservation).eq('visitor_id', id).eq('completed', false);
    if (finished) throw new Error('Your test result could not be saved.');
    completed = true;
    return { ...result, remaining: (await visitorStats()).remaining };
  } finally {
    if (!completed) await supabaseAdmin.from('visitor_trial_requests').delete().eq('id', reservation).eq('completed', false);
  }
}
export async function solveMemberTest(userId: string, input: SolveInput) { return solveForAccount(userId, input, undefined, await websiteBrowser(userId), true); }
