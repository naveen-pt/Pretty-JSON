const DEFAULTS = { extensionEnabled: true, theme: 'auto', defaultView: 'tree', expandLevel: 0 };

const enabled = document.getElementById('enabled');
const settingsBox = document.getElementById('settings');
const expandLevel = document.getElementById('expandLevel');

document.getElementById('version').textContent = `v${chrome.runtime.getManifest().version}`;

const save = (values) => chrome.storage.sync.set(values);
const applyTheme = (theme) => { document.documentElement.dataset.theme = theme; };

function markSelected(seg, value) {
  for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.value === value));
}

chrome.storage.sync.get(DEFAULTS, (s) => {
  enabled.checked = s.extensionEnabled !== false;
  settingsBox.disabled = !enabled.checked;
  for (const seg of document.querySelectorAll('.seg')) markSelected(seg, String(s[seg.dataset.key]));
  expandLevel.value = String(s.expandLevel);
  applyTheme(s.theme);
});

enabled.addEventListener('change', () => {
  settingsBox.disabled = !enabled.checked;
  save({ extensionEnabled: enabled.checked });
});

for (const seg of document.querySelectorAll('.seg')) {
  seg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-value]');
    if (!btn) return;
    markSelected(seg, btn.dataset.value);
    save({ [seg.dataset.key]: btn.dataset.value });
    if (seg.dataset.key === 'theme') applyTheme(btn.dataset.value);
  });
}

expandLevel.addEventListener('change', () => save({ expandLevel: Number(expandLevel.value) }));
