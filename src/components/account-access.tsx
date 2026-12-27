import { createContext, useContext, useEffect, useState, type ReactNode, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/password-input';
import { SharedLogin } from '@/components/shared-login';

const AccountContext = createContext<{ user: User | null; ready: boolean; recovery: boolean }>({ user: null, ready: false, recovery: false });
export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setReady(true);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') { setRecovery(false); queryClient.clear(); }
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        void router.invalidate();
        if (event !== 'SIGNED_OUT') void queryClient.invalidateQueries();
      }
    });
    void supabase.auth.getSession().then(({ data }) => { if (active) { setUser(data.session?.user ?? null); setReady(true); } });
    return () => { active = false; subscription.unsubscribe(); };
  }, [queryClient, router]);
  useEffect(() => {
    let active = true;
    if (user) {
      void supabase.from('profiles').select('theme').eq('id',user.id).single().then(({data}) => {
        if(active && data && ['light','dark','glass'].includes(data.theme)) document.documentElement.dataset['siteTheme']=data.theme;
      });
    } else if (ready) document.documentElement.dataset['siteTheme']='light';
    return () => {active=false;};
  },[user?.id,ready]);
  return <AccountContext.Provider value={{ user, ready, recovery }}><SharedLogin />{children}</AccountContext.Provider>;
}
export function useAccount() { return useContext(AccountContext); }

export function AccountAccess() {
  const { user, ready } = useAccount();
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMessage('If an account exists, check your email for a password reset link.');
      } else if (mode === 'signup') {
        if (password !== confirm) throw new Error('Passwords do not match.');
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        setPassword('');
        if (!data.session) setMessage('Check your email to confirm your account, then log in.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setPassword('');
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  if (!ready) return <p className="mt-4 text-sm text-muted-foreground">Loading account…</p>;
  if (user) return <div className="mt-4 flex flex-wrap items-center gap-3 text-sm"><span>{user.email}</span><Button variant="outline" onClick={async () => {
    await queryClient.cancelQueries(); queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
  }}>Sign out</Button>{message && <p role="status">{message}</p>}</div>;
  return <div className="mt-4 rounded-xl bg-muted p-4">
    <p className="mb-4 text-sm">Sign in to unlock 15 free answers daily. The website and extension share your allowance.</p>
    <form onSubmit={submit} className="space-y-3">
      <div className="space-y-2"><Label htmlFor="account-email">Email</Label><Input id="account-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></div>
      {mode !== 'forgot' && <div className="space-y-2"><Label htmlFor="account-password">Password</Label><PasswordInput id="account-password" label="Password" minLength={6} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required value={password} onChange={e => setPassword(e.target.value)} /></div>}
      {mode === 'signup' && <div className="space-y-2"><Label htmlFor="account-confirm">Confirm password</Label><PasswordInput id="account-confirm" label="Confirm password" minLength={6} autoComplete="new-password" required value={confirm} onChange={e => setConfirm(e.target.value)} /></div>}
      <Button type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Sign up' : mode === 'forgot' ? 'Send reset link' : 'Login'}</Button>
    </form>
    <div className="mt-2 flex flex-wrap gap-3"><Button variant="link" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage(''); }}>{mode === 'login' ? 'Sign up' : 'Login'}</Button>{mode === 'login' && <Button variant="link" onClick={() => { setMode('forgot'); setMessage(''); }}>Forgot password?</Button>}</div>
    {message && <p role="status" className="mt-3 text-sm">{message}</p>}
  </div>;
}
