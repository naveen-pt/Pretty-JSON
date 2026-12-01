function prettyJsonView(rawPre) {
  if (window.__prettyJsonLoaded) return;
  window.__prettyJsonLoaded = true;

  const rawText = rawPre.textContent;
  let data;
  try {
    data = JSON.parse(rawText);
  } catch (e) {
    return;
  }

  // ---------------------------------------------------------------- rendering

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ESC[c]);
  const TOGGLE = '<span class="pj-toggle" title="Collapse/expand (Alt+click: include all children)"></span>';
  const LARGE_BLOCK = 50;
  const URL_RE = /^https?:\/\/[^\s"<>]+$/i;

  const isCollapsible = (v) =>
    v !== null && typeof v === 'object' && (Array.isArray(v) ? v.length > 0 : Object.keys(v).length > 0);

  function renderString(value, out) {
    const inner = esc(JSON.stringify(value).slice(1, -1));
    if (value.length < 2048 && URL_RE.test(value)) {
      out.push('<span class="pj-string">"<a class="pj-link" href="', esc(value),
        '" target="_blank" rel="noopener noreferrer">', inner, '</a>"</span>');
    } else {
      out.push('<span class="pj-string">"', inner, '"</span>');
    }
  }

  function renderValue(value, out) {
    if (value === null) { out.push('<span class="pj-null">null</span>'); return; }
    switch (typeof value) {
      case 'string': renderString(value, out); return;
      case 'number': out.push('<span class="pj-number">', String(value), '</span>'); return;
      case 'boolean': out.push('<span class="pj-boolean">', String(value), '</span>'); return;
    }

    const isArr = Array.isArray(value);
    const keys = isArr ? null : Object.keys(value);
    const len = isArr ? value.length : keys.length;
    const open = isArr ? '[' : '{';
    const close = isArr ? ']' : '}';
    if (len === 0) { out.push(open, close); return; }

    out.push('<span class="pj-node">', open, len > LARGE_BLOCK ? '<ul class="pj-block pj-many">' : '<ul class="pj-block">');
    for (let i = 0; i < len; i++) {
      const child = isArr ? value[i] : value[keys[i]];
      out.push('<li>');
      if (isCollapsible(child)) out.push(TOGGLE);
      if (!isArr) out.push('<span class="pj-key">', esc(JSON.stringify(keys[i])), '</span>: ');
      renderValue(child, out);
      if (i < len - 1) out.push(',');
      out.push('</li>');
    }
    out.push('</ul><span class="pj-ellipsis">', sizeLabel(len, isArr), '</span>', close, '</span>');
  }

  function renderTree(value) {
    const out = ['<div class="pj-root">'];
    if (isCollapsible(value)) out.push(TOGGLE);
    renderValue(value, out);
    out.push('</div>');
    return out.join('');
  }

  function sizeLabel(n, isArr) {
    const unit = isArr ? (n === 1 ? 'item' : 'items') : (n === 1 ? 'key' : 'keys');
    return `${n < 1000 ? n : n.toLocaleString()} ${unit}`; // toLocaleString is slow per call

  }
  const countLabel = (value) =>
    Array.isArray(value) ? sizeLabel(value.length, true) : sizeLabel(Object.keys(value).length, false);

  function enableToggling(container) {
    container.addEventListener('click', (e) => {
      const hit = e.target.closest('.pj-toggle, .pj-ellipsis');
      if (!hit || !container.contains(hit)) return;
      const holder = hit.classList.contains('pj-toggle') ? hit.parentElement : hit.parentElement.parentElement;
      const collapse = !holder.classList.contains('pj-collapsed');
      holder.classList.toggle('pj-collapsed', collapse);
      if (e.altKey) {
        holder.querySelectorAll('.pj-toggle').forEach((t) => t.parentElement.classList.toggle('pj-collapsed', collapse));
      }
    });
  }

  // ---------------------------------------------------------------- helpers

  const el = (tag, className, html) => {
    const node = document.createElement(tag);
    node.className = className;
    if (html) node.innerHTML = html;
    return node;
  };

  const svg = (d) =>
    `<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" ` +
    `stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    search: svg('<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5 14 14"/>'),
    expand: svg('<path d="M4.5 6 8 2.5 11.5 6M4.5 10 8 13.5 11.5 10"/>'),
    collapse: svg('<path d="M4.5 2.5 8 6l3.5-3.5M4.5 13.5 8 10l3.5 3.5"/>'),
    copy: svg('<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5V3A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5"/>'),
    save: svg('<path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 13.5h11"/>'),
    caret: svg('<path d="m5 6.5 3 3 3-3"/>'),
    close: svg('<path d="m4 4 8 8M12 4l-8 8"/>'),
  };

  const formatBytes = (n) =>
    n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;

  function describe(value) {
    if (Array.isArray(value)) return `Array \u00b7 ${countLabel(value)}`;
    if (value !== null && typeof value === 'object') return `Object \u00b7 ${countLabel(value)}`;
    return value === null ? 'null' : typeof value;
  }

  let prettyText;
  const pretty = () => (prettyText ??= JSON.stringify(data, null, 2));

  // ---------------------------------------------------------------- page structure

  const root = document.documentElement;

  const main = el('pre', 'pj-formatted pj-main');
  try {
    main.innerHTML = renderTree(data);
  } catch (e) {
    console.warn('Pretty-JSON: could not render', e);
    return;
  }
  enableToggling(main);

  const rawView = el('pre', 'pj-raw');
  rawView.textContent = rawText;

  rawPre.style.display = 'none';
  rawPre.after(main, rawView);
  root.classList.add('pj-active');

  const header = el('div', 'pj-header', `
    <div class="pj-brand"><span class="pj-logo">{ }</span><span class="pj-brand-name">Pretty-JSON</span></div>
    <div class="pj-tabs" role="tablist">
      <button type="button" class="pj-tab" role="tab" data-mode="tree" aria-selected="true">Tree</button>
      <button type="button" class="pj-tab" role="tab" data-mode="raw" aria-selected="false">Raw</button>
    </div>
    <button type="button" class="pj-btn pj-q-btn" data-act="query" aria-pressed="false" title="Query with JMESPath">${ICON.search}<span>Query</span></button>
    <span class="pj-sep"></span>
    <div class="pj-group pj-tree-only">
      <button type="button" class="pj-btn pj-icon" data-act="expand" title="Expand all">${ICON.expand}</button>
      <div class="pj-dd pj-split">
        <button type="button" class="pj-btn pj-icon" data-act="collapse" title="Collapse all">${ICON.collapse}</button>
        <button type="button" class="pj-btn pj-caret" data-menu title="Expand to level\u2026">${ICON.caret}</button>
        <div class="pj-menu" role="menu">
          <button type="button" role="menuitem" data-level="1">Expand to level 1</button>
          <button type="button" role="menuitem" data-level="2">Expand to level 2</button>
          <button type="button" role="menuitem" data-level="3">Expand to level 3</button>
        </div>
      </div>
    </div>
    <div class="pj-group pj-raw-only">
      <button type="button" class="pj-btn" data-act="wrap" aria-pressed="true" title="Wrap long lines">Wrap</button>
      <button type="button" class="pj-btn" data-act="indent" aria-pressed="false" title="Show with 2-space indentation">Format</button>
    </div>
    <span class="pj-spacer"></span>
    <span class="pj-info"></span>
    <div class="pj-dd">
      <button type="button" class="pj-btn" data-menu title="Copy">${ICON.copy}<span>Copy</span>${ICON.caret}</button>
      <div class="pj-menu pj-menu-right" role="menu">
        <button type="button" role="menuitem" data-copy="formatted">Formatted JSON</button>
        <button type="button" role="menuitem" data-copy="minified">Minified JSON</button>
        <hr>
        <button type="button" role="menuitem" data-copy="value" class="pj-needs-sel">Selected value</button>
        <button type="button" role="menuitem" data-copy="path" class="pj-needs-sel">Selected path</button>
      </div>
    </div>
    <button type="button" class="pj-btn" data-act="save" title="Save as .json file">${ICON.save}<span>Save</span></button>`);

  const side = el('div', 'pj-side', `
    <div class="pj-resizer" title="Drag to resize"></div>
    <div class="pj-side-head">
      <span class="pj-side-title">Query</span><span class="pj-side-hint">JMESPath</span>
      <button type="button" class="pj-btn pj-icon pj-side-close" title="Close">${ICON.close}</button>
    </div>
    <form class="pj-q-form">
      <input class="pj-q-input" type="text" placeholder="e.g. items[0].name" spellcheck="false" autocomplete="off">
      <button type="submit" class="pj-btn pj-primary">Run</button>
    </form>
    <div class="pj-q-out"></div>`);

  const status = el('div', 'pj-status', `
    <span class="pj-path"></span>
    <button type="button" class="pj-btn" data-act="copy-path" hidden>Copy path</button>
    <span class="pj-flash" aria-live="polite"></span>`);

  document.body.append(header, side, status);

  header.querySelector('.pj-info').textContent =
    `${describe(data)} \u00b7 ${formatBytes(new Blob([rawText]).size)}`;

  // ---------------------------------------------------------------- feedback & clipboard

  const flashEl = status.querySelector('.pj-flash');
  let flashTimer;
  function flash(message) {
    flashEl.textContent = message;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { flashEl.textContent = ''; }, 1800);
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (!ok) { flash('Copy failed'); return; }
    }
    flash(`Copied ${label}`);
  }

  // ---------------------------------------------------------------- paths & selection

  const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

  function pathOf(holder) {
    const segs = [];
    for (let h = holder; h && h.tagName === 'LI'; h = h.parentElement.parentElement.parentElement) {
      const key = h.querySelector(':scope > .pj-key');
      segs.push(key ? JSON.parse(key.textContent) : Array.prototype.indexOf.call(h.parentElement.children, h));
    }
    return segs.reverse();
  }

  // JMESPath syntax, so a copied path can be pasted straight into Query.
  function formatPath(segs) {
    if (!segs.length) return '@';
    let s = '';
    for (const seg of segs) {
      if (typeof seg === 'number') s += `[${seg}]`;
      else {
        const id = IDENT.test(seg) ? seg : JSON.stringify(seg);
        s += s ? `.${id}` : id;
      }
    }
    return s;
  }

  const valueAt = (segs) => segs.reduce((v, k) => v[k], data);

  const pathEl = status.querySelector('.pj-path');
  const copyPathBtn = status.querySelector('[data-act="copy-path"]');
  let hovered = null;
  let selected = null;

  function updateStatus() {
    const h = hovered || selected;
    pathEl.classList.toggle('pj-dim', !h);
    pathEl.textContent = h ? formatPath(pathOf(h)) : 'Click a value to select it';
    copyPathBtn.hidden = !selected;
  }

  function select(h) {
    selected?.classList.remove('pj-sel');
    selected = h;
    selected?.classList.add('pj-sel');
    updateStatus();
  }

  main.addEventListener('mouseover', (e) => {
    const h = e.target.closest('li') || e.target.closest('.pj-root');
    if (h === hovered) return;
    hovered?.classList.remove('pj-hover');
    hovered = h;
    if (h?.tagName === 'LI') h.classList.add('pj-hover');
    updateStatus();
  });
  main.addEventListener('mouseleave', () => {
    hovered?.classList.remove('pj-hover');
    hovered = null;
    updateStatus();
  });
  main.addEventListener('click', (e) => {
    if (e.target.closest('.pj-toggle, .pj-ellipsis, a')) return;
    if (!window.getSelection().isCollapsed) return; // user is selecting text
    const h = e.target.closest('li') || e.target.closest('.pj-root');
    select(h === selected ? null : h);
  });

  // ---------------------------------------------------------------- tree actions

  function setAllCollapsed(collapsed) {
    for (const t of main.querySelectorAll('.pj-toggle')) t.parentElement.classList.toggle('pj-collapsed', collapsed);
  }

  // Level 1 = root open, its children collapsed.
  function expandToLevel(level) {
    const walk = (holder, depth) => {
      holder.classList.toggle('pj-collapsed', depth >= level);
      const block = holder.querySelector(':scope > .pj-node > .pj-block');
      if (!block) return;
      for (const li of block.children) {
        if (li.firstElementChild?.classList.contains('pj-toggle')) walk(li, depth + 1);
      }
    };
    const top = main.querySelector('.pj-root');
    if (top.firstElementChild?.classList.contains('pj-toggle')) walk(top, 0);
  }

  function save() {
    let name = '';
    try { name = decodeURIComponent(location.pathname.split('/').pop() || ''); } catch (e) { /* keep default */ }
    name = name.replace(/[^\w.-]+/g, '_').replace(/^[._]+/, '') || 'data';
    if (!/\.json$/i.test(name)) name += '.json';
    const url = URL.createObjectURL(new Blob([rawText], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function copy(kind) {
    if (kind === 'formatted') copyText(pretty(), 'formatted JSON');
    else if (kind === 'minified') copyText(JSON.stringify(data), 'minified JSON');
    else if (!selected) return;
    else if (kind === 'path') copyText(formatPath(pathOf(selected)), 'path');
    else {
      const v = valueAt(pathOf(selected));
      copyText(typeof v === 'string' ? v : JSON.stringify(v, null, 2), 'value');
    }
  }

  // ---------------------------------------------------------------- header wiring

  const tabs = header.querySelectorAll('.pj-tab');
  function setMode(mode) {
    root.classList.toggle('pj-mode-raw', mode === 'raw');
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.mode === mode)));
  }

  const qBtn = header.querySelector('.pj-q-btn');
  const qInput = side.querySelector('.pj-q-input');
  function setQueryOpen(open) {
    root.classList.toggle('pj-q-open', open);
    qBtn.setAttribute('aria-pressed', String(open));
    if (open) qInput.focus();
  }

  function togglePressed(btn) {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(on));
    return on;
  }

  const actions = {
    query: () => setQueryOpen(!root.classList.contains('pj-q-open')),
    expand: () => setAllCollapsed(false),
    collapse: () => expandToLevel(1),
    wrap: (btn) => root.classList.toggle('pj-nowrap', !togglePressed(btn)),
    indent: (btn) => { rawView.textContent = togglePressed(btn) ? pretty() : rawText; },
    save,
  };

  function closeMenus(except) {
    header.querySelectorAll('.pj-dd-open').forEach((d) => { if (d !== except) d.classList.remove('pj-dd-open'); });
  }

  header.addEventListener('click', (e) => {
    const tab = e.target.closest('.pj-tab');
    if (tab) { setMode(tab.dataset.mode); return; }

    const trigger = e.target.closest('[data-menu]');
    if (trigger) {
      const dd = trigger.closest('.pj-dd');
      closeMenus(dd);
      if (dd.classList.toggle('pj-dd-open')) {
        dd.querySelectorAll('.pj-needs-sel').forEach((b) => { b.disabled = !selected; });
      }
      return;
    }

    const item = e.target.closest('[data-act], [data-level], [data-copy]');
    if (!item) return;
    closeMenus();
    if (item.dataset.level) expandToLevel(Number(item.dataset.level));
    else if (item.dataset.copy) copy(item.dataset.copy);
    else actions[item.dataset.act]?.(item);
  });

  document.addEventListener('click', (e) => { if (!header.contains(e.target)) closeMenus(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });

  copyPathBtn.addEventListener('click', () => copy('path'));

  // ---------------------------------------------------------------- query panel

  const qOut = side.querySelector('.pj-q-out');
  enableToggling(qOut);

  function showQueryMessage(text, isError) {
    qOut.replaceChildren(el('div', isError ? 'pj-q-msg pj-q-error' : 'pj-q-msg'));
    qOut.firstChild.textContent = text;
  }
  showQueryMessage('Type a JMESPath expression and press Enter.');

  side.querySelector('.pj-q-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = qInput.value.trim();
    if (!q) { showQueryMessage('Type a JMESPath expression and press Enter.'); return; }
    let result;
    try {
      result = jmespath.search(data, q);
    } catch (err) {
      showQueryMessage(`${err.name || 'Error'}: ${err.message}`, true);
      return;
    }
    const pre = el('pre', 'pj-formatted');
    pre.innerHTML = renderTree(result);
    qOut.replaceChildren(pre);
  });

  side.querySelector('.pj-side-close').addEventListener('click', () => setQueryOpen(false));

  const resizer = side.querySelector('.pj-resizer');
  resizer.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    resizer.setPointerCapture(e.pointerId);
    root.classList.add('pj-resizing');
    const move = (ev) => {
      const max = Math.max(280, window.innerWidth - 240);
      const width = Math.min(Math.max(window.innerWidth - ev.clientX, 280), max);
      root.style.setProperty('--pj-side-w', `${width}px`);
    };
    const end = () => {
      root.classList.remove('pj-resizing');
      resizer.removeEventListener('pointermove', move);
      resizer.removeEventListener('pointerup', end);
      resizer.removeEventListener('pointercancel', end);
    };
    resizer.addEventListener('pointermove', move);
    resizer.addEventListener('pointerup', end);
    resizer.addEventListener('pointercancel', end);
  });

  updateStatus();
}

{
  const pre = Array.from(document.body.children).find((el) => el.tagName === 'PRE');
  if (pre) prettyJsonView(pre);
}
