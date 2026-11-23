document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.getElementById('toggle-extension');

  chrome.storage.sync.get('extensionEnabled', (data) => {
    toggle.checked = data.extensionEnabled !== false;
  });

  toggle.addEventListener('change', () => {
    const enabled = toggle.checked;
    chrome.storage.sync.set({ extensionEnabled: enabled });

  });
});
