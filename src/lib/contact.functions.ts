import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { notifyOwner } from '@lovable.dev/email-js';
export const sendContact = createServerFn({ method: 'POST' }).inputValidator(z.object({ name: z.string().trim().min(1).max(100), email: z.email().max(254), message: z.string().trim().min(10).max(5000), trap: z.string().max(500) })).handler(async ({ data }) => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const id = crypto.randomUUID();
  const { error } = await supabaseAdmin.from('contact_submissions').insert({ id, name: data.name, email: data.email, message: data.message });
  if (error) throw new Error('Your message could not be saved. Please try again.');
  if (!data.trap) await notifyOwner({ subject: 'New CBS Quiz Answers contact message', text: `Name: ${data.name}\nEmail: ${data.email}\n\n${data.message}`, replyTo: data.email }, { apiKey: process.env['LOVABLE_API_KEY'], idempotencyKey: `contact-${id}` });
  return { success: true };
});
