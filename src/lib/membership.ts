export const MEMBERSHIP_PLANS = [
  { name: 'Pro Starter', monthly: 5, annualMonthly: 4.5, annualTotal: 54, monthlyCredits: 150, yearlyCredits: 1800 },
  { name: 'Pro Plus', monthly: 10, annualMonthly: 9, annualTotal: 108, monthlyCredits: 400, yearlyCredits: 4800 },
  { name: 'Pro Unlimited', monthly: 25, annualMonthly: 23, annualTotal: 276, monthlyCredits: null, yearlyCredits: null },
] as const;
export type UsageStats = { remaining: number; daily: number; subscription: number; referral: number; unlimited: boolean; today: number; total: number; testRemaining: number };
export function readUsage(value: unknown): UsageStats {
  if (!value || typeof value !== 'object') throw new Error('Answer counts are unavailable. Please retry.');
  const v = value as Record<string, unknown>;
  const number = (key: string) => { const n = v[key]; if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) throw new Error('Answer counts are unavailable. Please retry.'); return n; };
  return { remaining: number('remaining'), daily: number('daily'), subscription: number('subscription'), referral: number('referral'), unlimited: v['unlimited'] === true, today: number('today'), total: number('total'), testRemaining: number('testRemaining') };
}
export function expiryWithGrace(termEnd: Date, interval: 'month' | 'year'): Date {
  const result = new Date(termEnd);
  if (interval === 'month') result.setUTCDate(result.getUTCDate() + 5);
  else { const originalDay = result.getUTCDate(); result.setUTCDate(1); result.setUTCMonth(result.getUTCMonth() + 1); const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate(); result.setUTCDate(Math.min(originalDay, lastDay)); }
  return result;
}
export function passwordsMatch(password: string, confirm: string) { return password === confirm; }
export function usageRange(offset: number, now = new Date()) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  end.setUTCDate(end.getUTCDate() - Math.max(0, offset) * 30);
  const start = new Date(end); start.setUTCDate(start.getUTCDate() - 29);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}
export function pageHead(title: string, description: string, privatePage = false) {
  return { meta: [{ title: `${title} — CBS Quiz Answers` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} — CBS Quiz Answers` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, ...(privatePage ? [{ name: 'robots', content: 'noindex' }] : [])] };
}
