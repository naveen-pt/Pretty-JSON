function prettyJsonView(rawPre) {
  if (window.__prettyJsonLoaded) return;
  window.__prettyJsonLoaded = true;

  let data;
  try {
    data = JSON.parse(rawPre.textContent);
  } catch (e) {
    return;
  }

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ESC[c]);
  const TOGGLE = '<span class="pj-toggle" title="Click to collapse/expand (Alt+click: all children)"></span>';
  const LARGE_BLOCK = 50;

  const isCollapsible = (v) =>
    v !== null && typeof v === 'object' && (Array.isArray(v) ? v.length > 0 : Object.keys(v).length > 0);

  function renderValue(value, out) {
    if (value === null) { out.push('<span class="pj-null">null</span>'); return; }
    switch (typeof value) {
      case 'string': out.push('<span class="pj-string">', esc(JSON.stringify(value)), '</span>'); return;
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
    const unit = isArr ? (len === 1 ? 'item' : 'items') : (len === 1 ? 'key' : 'keys');
    out.push('</ul><span class="pj-ellipsis">… ', String(len), ' ', unit, ' …</span>', close, '</span>');
  }

  function renderTree(value) {
    const out = ['<div class="pj-root">'];
    if (isCollapsible(value)) out.push(TOGGLE);
    renderValue(value, out);
    out.push('</div>');
    return out.join('');
  }

  function enableToggling(container) {
    container.addEventListener('click', (e) => {
      const hit = e.target.closest('.pj-toggle, .pj-ellipsis');
      if (!hit || !container.contains(hit)) return;
      const holder = hit.classList.contains('pj-toggle') ? hit.parentElement : hit.parentElement.parentElement;
      const collapse = !holder.classList.contains('pj-collapsed');
      holder.classList.toggle('pj-collapsed', collapse);
      if (e.altKey) {
        holder.querySelectorAll('.pj-toggle').forEach(t => t.parentElement.classList.toggle('pj-collapsed', collapse));
      }
    });
  }

  const formatted = document.createElement('pre');
  formatted.className = 'pj-formatted';
  try {
    formatted.innerHTML = renderTree(data);
  } catch (e) {
    console.warn('Pretty-JSON: could not render', e);
    return;
  }
  enableToggling(formatted);
  document.documentElement.classList.add('pj-active');
  rawPre.after(formatted);
  rawPre.style.display = 'none';

  const toolbar = document.createElement('div');
  toolbar.className = 'pj-toolbar';
  toolbar.innerHTML = `
    <button class="pj-btn-prettify pj-selected">Prettify</button>
    <button class="pj-btn-query">Query</button>
    <button class="pj-btn-raw">Raw</button>`;
  document.body.appendChild(toolbar);

  const buttons = {
    prettify: toolbar.querySelector('.pj-btn-prettify'),
    query: toolbar.querySelector('.pj-btn-query'),
    raw: toolbar.querySelector('.pj-btn-raw'),
  };
  const select = (name) => {
    for (const [k, b] of Object.entries(buttons)) b.classList.toggle('pj-selected', k === name);
  };

  const sideBox = document.createElement('div');
  sideBox.className = 'pj-side';
  sideBox.innerHTML = `
   <div class="pj-top">
    <div class="pj-search">
        <input type="text" class="pj-search-input" placeholder="JMESPath query  e.g. items[0].name">
        <button class="pj-search-button">
          <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="20" height="20" viewBox="0 0 50 50">
            <path fill="#ffffff" d="M 21 3 C 11.601563 3 4 10.601563 4 20 C 4 29.398438 11.601563 37 21 37 C 24.355469 37 27.460938 36.015625 30.09375 34.34375 L 42.375 46.625 L 46.625 42.375 L 34.5 30.28125 C 36.679688 27.421875 38 23.878906 38 20 C 38 10.601563 30.398438 3 21 3 Z M 21 7 C 28.199219 7 34 12.800781 34 20 C 34 27.199219 28.199219 33 21 33 C 13.800781 33 8 27.199219 8 20 C 8 12.800781 13.800781 7 21 7 Z"></path>
          </svg>
        </button>
    </div>
   </div>
   <div class="pj-results"><div class="pj-search-result"></div></div>`;
  document.body.appendChild(sideBox);

  const searchInput = sideBox.querySelector('.pj-search-input');
  const resultContainer = sideBox.querySelector('.pj-search-result');
  enableToggling(resultContainer);

  const performSearch = () => {
    try {
      resultContainer.innerHTML = renderTree(jmespath.search(data, searchInput.value));
    } catch (error) {
      resultContainer.textContent = 'Error: Please check your query';
    }
  };
  sideBox.querySelector('.pj-search-button').addEventListener('click', performSearch);
  searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') performSearch(); });

  buttons.raw.addEventListener('click', () => {
    select('raw');
    sideBox.classList.remove('pj-open');
    rawPre.style.display = 'block';
    formatted.style.display = 'none';
  });

  buttons.prettify.addEventListener('click', () => {
    select('prettify');
    sideBox.classList.remove('pj-open');
    rawPre.style.display = 'none';
    formatted.style.display = 'block';
  });

  buttons.query.addEventListener('click', () => {
    select('query');
    sideBox.classList.add('pj-open');
    searchInput.focus();
  });
}

{
  const pre = Array.from(document.body.children).find((el) => el.tagName === 'PRE');
  if (pre) prettyJsonView(pre);
}
