# Current tasks

- [x] Double floating-panel remaining-count text to 11px and remove “Question detected”; browser simulation and all 55 tests pass. Package version 1.6.2.
- [ ] Add paid membership that continues answering after free allowance exhaustion (waiting for membership price, billing interval, paid allowance and payment setup).
- [ ] Investigate remaining incorrect answers (waiting for complete failing questions and correct answers; no perfect-accuracy guarantee).

- [x] Stop indefinite extension loading: 55 tests pass; browser simulation checks successful answers, timeout/retry and floating-panel fallback. Real temporary-account Gemini answer was correct in 1.2 seconds. Native Chrome installation remains unverified.
- [x] Halve answer-count text sizes (popup 12px, floating panel 5.5px); package version 1.6.1.

- [x] Enforce the shared-browser daily allowance and disable incognito. Live isolated checks verified exhaustion across accounts, UTC reset, refunds and pending reservations; popup/shortcut/menu incognito guards checked in simulations.
- [x] Load floating-panel remaining answers directly from the server; real temporary-account browser check verified popup 15/0/0, panel Remaining: 15, and identifier retention on sign-out. Package version 1.6.0. Native Chrome installation remains unverified.

- [x] Use CBS Quiz Answers, not the AI provider name, in the signed-out answer prompt.
- [x] Verify current answer counts and clear failure/retry display in the popup. A real temporary account loaded 15/0/0; a stubbed successful-answer response verified 14/1/1 because Gemini reported a usage limit during the live answer check.
- [x] Published answer-count service is active; the unauthenticated live endpoint now returns 401 as expected.

- [x] Add email login, signup, confirmation and password recovery to the extension. Confirmation UI checked with a stub; real email delivery and completed reset remain unverified.
- [x] Enforce signed-in access and 15 daily answers across popup, shortcuts, menu and website; count successful answers only. A temporary account confirmed 15 successful answers, concurrent over-limit rejection, and daily rollover preserving lifetime totals.
- [x] Add Sign out beside the theme dropdown and clear account-specific results; cancel pending requests on sign-out.
- [x] Show remaining answers, answers today and lifetime answers in the popup; checked with real answer counts in a simulated extension view.
- [x] Verify account controls and allowance, pass all 29 tests, package extension version 1.5.0. Native Chrome installation and email delivery have not been checked.
- [ ] Reproduce the two original PHC exam questions with all original options and definitions (waiting for original screenshots/notes).
