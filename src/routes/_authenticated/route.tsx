import { createFileRoute, redirect } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { memberQuery } from '@/lib/member.queries';
import { MemberLayout, MemberError } from '@/components/member-layout';
export const Route = createFileRoute('/_authenticated')({ ssr: false, beforeLoad: async () => { const { data, error } = await supabase.auth.getUser(); if (error || !data.user) throw redirect({ to: '/auth' }); return { memberId: data.user.id }; }, loader: ({ context }) => context.queryClient.ensureQueryData(memberQuery(context.memberId)), component: MemberLayout, errorComponent: MemberError, notFoundComponent: () => <p>Member page not found.</p>, pendingComponent: () => <p className="p-8 text-muted-foreground">Opening your study space…</p> });
