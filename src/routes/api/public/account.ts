import { createFileRoute } from '@tanstack/react-router';
import { ACCOUNT_CORS, AccountError, accountStats, requireAccount, registerBrowser } from '@/lib/accounts.server';

export const Route = createFileRoute('/api/public/account')({
  server: { handlers: {
    OPTIONS: async () => new Response(null, { status: 204, headers: ACCOUNT_CORS }),
    GET: async ({ request }) => {
      try {
        const userId = await requireAccount(request);
        const browserToken = await registerBrowser(userId, request.headers.get('X-CBS-Browser'));
        return Response.json({ success: true, browserToken, usage: await accountStats(userId, browserToken) }, { headers: ACCOUNT_CORS });
      } catch (error) {
        return Response.json({ success: false, error: error instanceof AccountError ? error.message : 'Account service unavailable.' }, { status: error instanceof AccountError ? error.status : 503, headers: ACCOUNT_CORS });
      }
    },
  } },
});
