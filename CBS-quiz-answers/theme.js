// One light-first palette for the popup and floating answer panel.
globalThis.CBSTheme = (() => {
  const palettes = {
    light: {
      bg: '#faf8fc', card: '#ffffff', inset: '#fcfbfe', soft: '#f0eaf8',
      text: '#30213f', muted: '#756582', border: '#e6deef', accent: '#7543bd',
      answer: '#f4effc', answerText: '#55308b', answerBorder: '#d9c6f2',
      error: '#a92d50', errorBg: '#fff1f5', errorBorder: '#f2c4d2',
      success: '#207857', warning: '#8a611e', blur: 'none', scheme: 'light'
    },
    dark: {
      bg: '#1d1628', card: '#292034', inset: '#211a2c', soft: '#392b48',
      text: '#f6efff', muted: '#c0acce', border: '#4a385d', accent: '#caa5fb',
      answer: '#352345', answerText: '#e3ccff', answerBorder: '#76519c',
      error: '#ffb3ca', errorBg: '#482437', errorBorder: '#a85573',
      success: '#86d8b6', warning: '#edd19b', blur: 'none', scheme: 'dark'
    },
    glass: {
      bg: 'rgba(250,247,255,.78)', card: 'rgba(255,255,255,.7)',
      inset: 'rgba(255,255,255,.55)', soft: 'rgba(230,218,247,.6)',
      text: '#30213f', muted: '#685578', border: 'rgba(178,146,212,.45)', accent: '#7040b6',
      answer: 'rgba(238,226,255,.68)', answerText: '#55308b', answerBorder: 'rgba(174,134,226,.6)',
      error: '#a92d50', errorBg: 'rgba(255,237,244,.8)', errorBorder: '#efb6c9',
      success: '#207857', warning: '#8a611e', blur: 'blur(20px)', scheme: 'light'
    }
  };
  let current = 'light';
  const subscribers = new Set();
  const normalize = value => Object.hasOwn(palettes, value) ? value : 'light';
  function apply(element, value = current) {
    const theme = normalize(value);
    element.dataset.cbsTheme = theme;
    for (const [key, color] of Object.entries(palettes[theme])) element.style.setProperty(`--cbs-${key}`, color);
    element.style.colorScheme = palettes[theme].scheme;
  }
  function update(value) { current = normalize(value); subscribers.forEach(listener => listener(current)); }
  const ready = chrome.storage.local.get('selectedTheme').then(saved => update(saved.selectedTheme));
  chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes.selectedTheme) update(changes.selectedTheme.newValue); });
  return {
    apply, ready,
    subscribe(listener) { subscribers.add(listener); listener(current); },
    async set(value) {
      const next=normalize(value);
      if (chrome.runtime?.sendMessage) {
        const result=await chrome.runtime.sendMessage({action:'UPDATE_PREFERENCES',preferences:{theme:next}});
        if(!result?.success) throw new Error(result?.error||'Your appearance could not be saved. Please retry.');
      }
      await chrome.storage.local.set({selectedTheme:next});
      update(next);
    }
  };
})();
