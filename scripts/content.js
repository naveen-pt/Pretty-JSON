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

  chrome.storage.sync.get('extensionEnabled', (data) => {
    if (data.extensionEnabled !== false) {
      chrome.runtime.sendMessage({ type: 'pretty-json:inject' });
    }
  });
})();
