// Shared appearance for the popup and the in-page answer panel.
globalThis.CBSTheme = (() => {
  const palettes = {
    dark: {
      bg: "#0b1020", card: "#111c30", inset: "#0b1426", soft: "#17243a",
      text: "#f8fafc", muted: "#a6b5ca", border: "#334155", accent: "#67e8f9",
      answer: "#172554", answerText: "#bfdbfe", answerBorder: "#2563eb",
      error: "#fecdd3", errorBg: "#3b1723", errorBorder: "#9f334a",
      success: "#34d399", warning: "#fbbf24", blur: "none", scheme: "dark"
    },
    light: {
      bg: "#ffffff", card: "#f8fafc", inset: "#ffffff", soft: "#e2e8f0",
      text: "#0f172a", muted: "#475569", border: "#cbd5e1", accent: "#0369a1",
      answer: "#eff6ff", answerText: "#1e40af", answerBorder: "#93c5fd",
      error: "#9f1239", errorBg: "#fff1f2", errorBorder: "#fda4af",
      success: "#047857", warning: "#92400e", blur: "none", scheme: "light"
    },
    glass: {
      bg: "rgba(15,23,42,.72)", card: "rgba(30,41,59,.58)",
      inset: "rgba(15,23,42,.45)", soft: "rgba(71,85,105,.5)",
      text: "#ffffff", muted: "#d1dbea", border: "rgba(226,232,240,.32)", accent: "#a5f3fc",
      answer: "rgba(30,64,175,.35)", answerText: "#eff6ff", answerBorder: "rgba(147,197,253,.6)",
      error: "#fecdd3", errorBg: "rgba(136,19,55,.45)", errorBorder: "#fb7185",
      success: "#6ee7b7", warning: "#fde68a", blur: "blur(18px)", scheme: "dark"
    }
  };
  let current = "dark";
  const subscribers = new Set();
  const normalize = value => Object.hasOwn(palettes, value) ? value : "dark";
  function apply(element, value = current) {
    const theme = normalize(value);
    element.dataset.cbsTheme = theme;
    for (const [key, color] of Object.entries(palettes[theme])) {
      element.style.setProperty(`--cbs-${key}`, color);
    }
    element.style.colorScheme = palettes[theme].scheme;
  }
  function update(value) {
    current = normalize(value);
    subscribers.forEach(listener => listener(current));
  }
  const ready = chrome.storage.local.get("selectedTheme").then(saved => update(saved.selectedTheme));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.selectedTheme) update(changes.selectedTheme.newValue);
  });
  return {
    apply, ready,
    subscribe(listener) { subscribers.add(listener); listener(current); },
    async set(value) {
      update(value);
      await chrome.storage.local.set({ selectedTheme: current });
    }
  };
})();