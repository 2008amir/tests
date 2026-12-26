import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { MessageSquare, ArrowUpRight } from 'lucide-react';
import { PublicLayout, PageIntro } from '@/components/public-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { sendContact } from '@/lib/contact.functions';
import { pageHead } from '@/lib/membership';
export const Route = createFileRoute('/contacts')({ head: () => pageHead('Contacts', 'Get in touch with the CBS Quiz Answers team about your account, a question or feedback.'), component: Contacts });
function Contacts() { const send = useServerFn(sendContact); const mutation = useMutation({ mutationFn: send }); const [name,setName] = useState(''); const [email,setEmail] = useState(''); const [message,setMessage] = useState(''); const [trap,setTrap] = useState('');
  function submit(e: FormEvent) { e.preventDefault(); mutation.mutate({ data: { name,email,message,trap } }); }
  return <PublicLayout><main className="mx-auto max-w-6xl px-5 py-16"><PageIntro eyebrow="WE’RE LISTENING" title="Let’s talk." description="A question about your account, an answer that needs a second look, or an idea for CBS? Send a message to the team." /><div className="grid gap-10 md:grid-cols-[1fr_1.2fr]"><div className="rounded-2xl border border-border bg-card p-8"><MessageSquare className="text-primary" size={30} /><h2 className="mt-6 font-display text-2xl font-semibold">Better learning starts with a conversation.</h2><p className="mt-4 text-sm leading-7 text-muted-foreground">For an incorrect answer, include the full question, every option, and the expected answer. Please don’t include passwords or sensitive information.</p></div><form onSubmit={submit} className="space-y-5 rounded-2xl border border-border bg-card p-8"><div><Label htmlFor="contact-name">Your name</Label><Input id="contact-name" className="mt-2" required maxLength={100} value={name} onChange={e=>setName(e.target.value)} /></div><div><Label htmlFor="contact-email">Email</Label><Input id="contact-email" className="mt-2" type="email" required value={email} onChange={e=>setEmail(e.target.value)} /></div><div><Label htmlFor="contact-message">Message</Label><Textarea id="contact-message" className="mt-2" rows={6} required minLength={10} maxLength={5000} value={message} onChange={e=>setMessage(e.target.value)} /></div><div className="hidden" aria-hidden="true"><label htmlFor="contact-website">Leave this empty</label><input id="contact-website" tabIndex={-1} autoComplete="off" value={trap} onChange={e=>setTrap(e.target.value)} /></div><Button disabled={mutation.isPending} type="submit">{mutation.isPending ? 'Sending…' : 'Send message'} <ArrowUpRight size={16} /></Button>{mutation.isSuccess && <p role="status" className="text-sm text-success">Your message has been received.</p>}{mutation.isError && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}</form></div></main></PublicLayout>;
}
