<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The Chrome extension source lives in `CBS-quiz-answers/`; its server address is set only in `CBS-quiz-answers/config.js`. Why: one place to change when the published address changes.
- After any change to the extension, rebuild `public/cbs-quiz-answers.zip` from that folder (without `test.html`). Why: the site's download button serves that file.
- The extension calls `src/routes/api/public/solve.ts`; the web page calls the `solveQuiz` server function; both share `src/lib/solve.server.ts` and the rules in `src/lib/quiz.ts`. Why: one answer pipeline for both callers.
- `CBS-quiz-backend/` is the retired local Express server, kept for reference only; do not extend it.
- AI answers come from the providers' own APIs (Gemini, OpenAI, OpenRouter, Groq) with keys in project secrets named `<PROVIDER>_API_KEY`; optional `<PROVIDER>_MODEL` overrides the model. Do not route answers through the Lovable AI Gateway. Why: the user chose their own provider keys.

- App-owned email accounts use Lovable Cloud Auth; the extension bundles its SDK locally with chrome.storage.local session storage. Why: Manifest V3 disallows remotely hosted executable code.
- All answer entry points authenticate the caller and use accounts.server.ts for atomic server-owned reservations; only successful answers count, daily boundaries are UTC, and clients cannot modify counts. Why: popup, shortcuts and website must share one enforced allowance.

- Browser allowance identifiers are issued by the server, retained across extension sign-out, and sent on every extension account/solve call; website solves use an HTTP-only cookie. Why: account switching must not reset the server-owned browser allowance.

- Member website data lives in `member.*` and membership credit rules in service-role-only SQL reservations; public tests use server-issued HTTP-only visitor identifiers. Why: histories and allowances must persist and cannot be changed by clients.
- Shared website/extension sessions use a content-script bridge restricted to the configured published website and top frame; tokens never go in URLs or messages to quiz sites. Why: share one account without leaking credentials to arbitrary pages.

- Appearance and AI selection persist on profiles; extension changes use the authenticated account endpoint and website-scoped preference bridge, with local storage as its view cache. Why: both surfaces must show one account preference.
