import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync('CBS-quiz-answers/popup.js', 'utf8');
const start = source.indexOf('function renderUsage(usage)');
const end = source.indexOf('async function refreshUsage()', start);
function render(usage: unknown) {
  document.body.innerHTML = '<strong id="remainingAnswers"></strong><strong id="answersToday"></strong><strong id="answersTotal"></strong>';
  const solveBtn = { disabled: false };
  new Function('document', 'solveBtn', 'usage', `let remaining=0; const signedIn=true; const currentQuestion={success:true}; ${source.slice(start, end)}; renderUsage(usage);`)(document, solveBtn, usage);
  return solveBtn;
}
describe('extension answer count display', () => {
  it('shows all 15 free answers for a new account', () => {
    expect(render({ remaining: 15, today: 0, total: 0 }).disabled).toBe(false);
    expect(document.getElementById('remainingAnswers')?.textContent).toBe('15');
    expect(document.getElementById('answersToday')?.textContent).toBe('0');
    expect(document.getElementById('answersTotal')?.textContent).toBe('0');
  });
  it('shows a zero remaining count and keeps lifetime answers distinct', () => {
    expect(render({ remaining: 0, today: 15, total: 31 }).disabled).toBe(true);
    expect(document.getElementById('remainingAnswers')?.textContent).toBe('0');
    expect(document.getElementById('answersToday')?.textContent).toBe('15');
    expect(document.getElementById('answersTotal')?.textContent).toBe('31');
  });
  it.each([undefined, {}, { remaining: 15, today: 0 }, { remaining: -1, today: 0, total: 0 }])('rejects unavailable or invalid counts instead of making up zeros', usage => {
    expect(() => render(usage)).toThrow('Unable to load answer counts');
  });
});