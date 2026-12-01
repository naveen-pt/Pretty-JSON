(() => {
  const body = document.body;
  if (!body) return;

  let pre = null;
  for (const el of body.children) {
    if (el.tagName === 'PRE' && !pre) pre = el;
    else if (!el.classList.contains('json-formatter-container')) return;
  }
  if (!pre) return;

  if (!/^\s*[[{]/.test(pre.textContent.slice(0, 64))) return;

  // This is a raw JSON page. Settings are handed to viewer.js through a global:
  // scripts injected by the background share this content script's isolated world.
  const KEYS = ['extensionEnabled', 'theme', 'defaultView', 'expandLevel'];
  const inject = () => chrome.runtime.sendMessage({ type: 'pretty-json:inject' });

  chrome.storage.sync.get(KEYS, (settings) => {
    globalThis.__pjSettings = settings;
    if (settings.extensionEnabled !== false) inject();
  });

  // Apply the popup's on/off switch to this tab right away.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !changes.extensionEnabled) return;
    const enabled = changes.extensionEnabled.newValue !== false;
    const shown = document.documentElement.classList.contains('pj-active');
    if (enabled && !shown && !globalThis.__prettyJsonLoaded) inject();
    else if (!enabled && shown) location.reload();
  });
})();
