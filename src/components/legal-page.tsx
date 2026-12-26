import { PublicLayout, PageIntro } from './public-layout';
export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const privacy = kind === 'privacy';
  const sections = privacy ? [
    ['Information used by the app', 'Your account uses an email address and authentication credentials. Your private profile stores a display name, theme and essay typing preference. Your questions, suggested answers and credit usage are stored for your history and dashboard.'],
    ['Browser allowances and sessions', 'The website uses session storage managed by its account service and HTTP-only browser identifiers for test and daily allowances. The extension keeps its account session and browser allowance identifier in Chrome storage. Clearing browser data can remove these identifiers.'],
    ['AI processing', 'Questions and answer options are sent to the configured AI provider to generate suggestions. Do not include private, confidential or sensitive personal information in questions. Provider-specific retention and compliance details have not been verified for this draft.'],
    ['Referrals and contact messages', 'If you use a referral link or code, your display name and reward status are visible to the person who referred you. Your email is not shown to them. Contact messages are stored privately and sent as an owner notification when delivery is available.'],
    ['Payments and your choices', 'Payments are not configured and the app does not collect payment details. You can change your name, theme and typing preference in Settings. Use Contacts to request help with your account or stored information.'],
  ] : [
    ['Purpose and responsible use', 'CBS Quiz Answers provides AI-generated suggestions for learning and permitted practice. Do not use it for assessments that prohibit assistance, impersonation, or unlawful activity. You are responsible for following your institution’s rules.'],
    ['Accuracy and review', 'AI answers can be incorrect or incomplete. Review suggestions against reliable learning materials. CBS does not promise perfect accuracy or guaranteed results.'],
    ['Accounts and allowances', 'Visitors can try two questions per browser in total. Signed-in members have two free tests daily, then use their daily and extra answer credits. Free daily answers are shared across accounts used in the same browser extension and reset at midnight UTC. Failed answers do not use credits.'],
    ['Pro membership preview', 'Pro pricing is displayed for information only. Checkout, paid subscriptions and automatic renewal are not configured. The planned credit grace period is five days after a monthly term and one month after a yearly term.'],
    ['Support and changes', 'Contact the site owner through Contacts with questions about your account, a suggestion or an incorrect answer. These terms are a draft and must be reviewed by the business owner before publication.'],
  ];
  return <PublicLayout><main className="mx-auto max-w-3xl px-5 py-16"><PageIntro eyebrow="CLEAR AND SIMPLE" title={privacy ? 'Privacy policy' : 'Terms and conditions'} description="Draft for owner review. This page describes the current app; it is not legal advice." /><div className="space-y-8">{sections.map(([title,text]) => <section key={title} className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">{title}</h2><p className="mt-4 text-sm leading-7 text-muted-foreground">{text}</p></section>)}</div></main></PublicLayout>;
}
