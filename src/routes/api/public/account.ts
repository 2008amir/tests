import { createFileRoute } from '@tanstack/react-router';
import { ACCOUNT_CORS, AccountError, accountStats, requireAccount } from '@/lib/accounts.server';

export const Route = createFileRoute('/api/public/account')({
  server: { handlers: {
    OPTIONS: async () => new Response(null, { status: 204, headers: ACCOUNT_CORS }),
    GET: async ({ request }) => {
      try {
        const userId = await requireAccount(request);
        return Response.json({ success: true, usage: await accountStats(userId) }, { headers: ACCOUNT_CORS });
      } catch (error) {
        return Response.json({ success: false, error: error instanceof AccountError ? error.message : 'Account service unavailable.' }, { status: error instanceof AccountError ? error.status : 503, headers: ACCOUNT_CORS });
      }
    },
  } },
});
