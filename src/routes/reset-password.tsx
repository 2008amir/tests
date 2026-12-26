import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAccount, AccountAccess } from '@/components/account-access';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/password-input';

export const Route = createFileRoute('/reset-password')({
  head: () => ({ meta: [
    { title: 'Reset password — CBS Quiz Answers' },
    { name: 'description', content: 'Choose a new password for your CBS Quiz Answers account.' },
    { property: 'og:title', content: 'Reset password — CBS Quiz Answers' },
    { property: 'og:description', content: 'Recover your CBS Quiz Answers account.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: ResetPassword,
});
function ResetPassword() {
  const { recovery, user, ready } = useAccount();
  const [hasRecoveryHash, setHasRecoveryHash] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setHasRecoveryHash(new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery'); }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password !== confirm) { setMessage('Passwords do not match.'); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    await supabase.auth.signOut();
    setDone(true); setPassword(''); setConfirm('');
  }
  return <main className="min-h-screen bg-background px-5 py-16 text-foreground"><section className="mx-auto max-w-md rounded-2xl border border-border bg-card p-6">
    <h1 className="font-display text-2xl font-bold">Reset your password</h1>
    {done ? <p role="status" className="mt-4">Your password has been changed. Return to the extension and log in with your new password.</p> : !ready ? <p className="mt-4">Checking reset link…</p> : (recovery || hasRecoveryHash) && user ? <form onSubmit={submit} className="mt-5 space-y-4">
      <div className="space-y-2"><Label htmlFor="new-password">New password</Label><PasswordInput id="new-password" label="New password" required minLength={6} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="confirm-password">Confirm new password</Label><PasswordInput id="confirm-password" label="Confirm new password" required minLength={6} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} /></div>
      <Button disabled={busy} type="submit">{busy ? 'Saving…' : 'Save new password'}</Button>
    </form> : <><p className="mt-4 text-sm">Open the password reset link from your email. If it has expired, request a new link using Forgot password.</p><AccountAccess /></>}
    {message && <p role="alert" className="mt-4 text-sm">{message}</p>}
    <Link to="/" className="mt-6 inline-block text-sm underline">Back to CBS Quiz Answers</Link>
  </section></main>;
}
