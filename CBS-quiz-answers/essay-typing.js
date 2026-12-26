// 3L is the middle typing pace: approximately 60 words/minute (five letters/word).
globalThis.CBSEssayTyping = (() => {
  const LEVEL_DELAYS = [400, 300, 200, 150, 120, 90];
  async function type(text, write, { level = 3, cancelled = () => false, pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)) } = {}) {
    const delay = LEVEL_DELAYS[Math.max(0, Math.min(5, level - 1))];
    let current = '';
    for (const character of text) {
      if (cancelled()) return false;
      current += character;
      write(current);
      await pause(delay);
    }
    return !cancelled();
  }
  return { type, LEVEL_DELAYS };
})();
