chrome.runtime.onInstalled.addListener(() => {
  console.log('Extension installed.');
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type !== 'pretty-json:inject' || !sender.tab) return;
  const target = { tabId: sender.tab.id, frameIds: [sender.frameId ?? 0] };
  chrome.scripting
    .insertCSS({ target, files: ['scripts/main.css', 'scripts/nav.css', 'scripts/querypage.css'] })
    .then(() => chrome.scripting.executeScript({ target, files: ['scripts/jmespath.js', 'scripts/viewer.js'] }))
    .catch((err) => console.warn('Pretty-JSON: injection failed', err));
});
