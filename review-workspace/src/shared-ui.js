/* ResearchSpec Review Workspace — Shared Safe-DOM Helpers, Icons & 6-Theme Controller */
const RS_SVG_NS = 'http://www.w3.org/2000/svg';
const RS_THEME_KEY = 'researchspec:review-theme:v1';
const RS_THEMES = [
  { id: 'warm', label: '暖纸', tag: '暖羊皮纸 · 陶土' },
  { id: 'clear', label: '清纸', tag: '冷白极简 · 钴蓝' },
  { id: 'ink', label: '墨线', tag: '黑白印刷 · 朱红' },
  { id: 'moss', label: '苔原', tag: '鼠尾草纸 · 苔绿' },
  { id: 'abyss', label: '深海', tag: '深海军蓝 · 冰青' },
  { id: 'graphite', label: '石墨', tag: '中性石墨 · 玫红' },
];
const RS_THEME_MAP = Object.fromEntries(RS_THEMES.map((item) => [item.id, item]));

const RS_ICONS = {
  lock: [['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }], ['rect', { x: '4', y: '11', width: '16', height: '10', rx: '2' }]],
  download: [['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }], ['polyline', { points: '7 10 12 15 17 10' }], ['line', { x1: '12', y1: '15', x2: '12', y2: '3' }]],
  send: [['path', { d: 'M22 2 11 13' }], ['path', { d: 'M22 2 15 22l-4-9-9-4Z' }]],
  search: [['circle', { cx: '11', cy: '11', r: '7' }], ['path', { d: 'm21 21-4.3-4.3' }]],
  x: [['path', { d: 'M18 6 6 18M6 6l12 12' }]],
  minus: [['line', { x1: '5', y1: '12', x2: '19', y2: '12' }]],
  plus: [['line', { x1: '12', y1: '5', x2: '12', y2: '19' }], ['line', { x1: '5', y1: '12', x2: '19', y2: '12' }]],
  focus: [['path', { d: 'M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3' }]],
  chevUp: [['path', { d: 'm18 15-6-6-6 6' }]],
  chevDown: [['path', { d: 'm6 9 6 6 6-6' }]],
  chevRight: [['path', { d: 'm9 18 6-6-6-6' }]],
  returnPos: [['path', { d: 'M9 14 4 9l5-5' }], ['path', { d: 'M20 20v-7a4 4 0 0 0-4-4H4' }]],
  edit: [['path', { d: 'M12 20h9' }], ['path', { d: 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z' }]],
  trash: [['polyline', { points: '3 6 5 6 21 6' }], ['path', { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' }]],
  sparkles: [['path', { d: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z' }]],
  note: [['path', { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z' }], ['polyline', { points: '14 2 14 8 20 8' }], ['line', { x1: '8', y1: '13', x2: '16', y2: '13' }], ['line', { x1: '8', y1: '17', x2: '13', y2: '17' }]],
  alert: [['path', { d: 'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z' }], ['line', { x1: '12', y1: '9', x2: '12', y2: '13' }], ['line', { x1: '12', y1: '17', x2: '12.01', y2: '17' }]],
  checkCircle: [['circle', { cx: '12', cy: '12', r: '9' }], ['path', { d: 'm9 12 2 2 4-4' }]],
  check: [['polyline', { points: '20 6 9 17 4 12' }]],
  copy: [['rect', { x: '9', y: '9', width: '11', height: '11', rx: '2' }], ['path', { d: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }]],
  toc: [['line', { x1: '4', y1: '6', x2: '20', y2: '6' }], ['line', { x1: '4', y1: '12', x2: '15', y2: '12' }], ['line', { x1: '4', y1: '18', x2: '18', y2: '18' }]],
  book: [['path', { d: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20' }], ['path', { d: 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z' }]],
  message: [['path', { d: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z' }]],
  target: [['circle', { cx: '12', cy: '12', r: '9' }], ['circle', { cx: '12', cy: '12', r: '5' }], ['circle', { cx: '12', cy: '12', r: '1.5' }]],
  pinOff: [['line', { x1: '2', y1: '2', x2: '22', y2: '22' }], ['path', { d: 'M12 17v5' }], ['path', { d: 'M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11' }], ['path', { d: 'M15 9.34V6h1a2 2 0 0 0 0-4H7.89' }]],
  info: [['circle', { cx: '12', cy: '12', r: '9' }], ['line', { x1: '12', y1: '11', x2: '12', y2: '16' }], ['line', { x1: '12', y1: '8', x2: '12.01', y2: '8' }]],
  undo: [['path', { d: 'M9 5 4 10l5 5' }], ['path', { d: 'M4 10h10a6 6 0 0 1 6 6v2' }]],
  redo: [['path', { d: 'M15 5l5 5-5 5' }], ['path', { d: 'M20 10H10a6 6 0 0 0-6 6v2' }]],
  fold: [['path', { d: 'm6 3 6 6 6-6' }], ['path', { d: 'M6 21l6-6 6 6' }]],
  split: [['line', { x1: '12', y1: '3', x2: '12', y2: '21' }], ['path', { d: 'M8 5H3v14h5' }], ['path', { d: 'M16 5h5v14h-5' }]],
  leftPane: [['rect', { x: '3', y: '3', width: '18', height: '18', rx: '2' }], ['line', { x1: '9', y1: '3', x2: '9', y2: '21' }]],
  rightPane: [['rect', { x: '3', y: '3', width: '18', height: '18', rx: '2' }], ['line', { x1: '15', y1: '3', x2: '15', y2: '21' }]],
  upload: [['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }], ['polyline', { points: '17 8 12 3 7 8' }], ['line', { x1: '12', y1: '3', x2: '12', y2: '15' }]],
};

function rsSvgEl(tag, attrs) {
  const node = document.createElementNS(RS_SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, String(v));
  return node;
}

function rsIcon(name, size) {
  const svg = rsSvgEl('svg', { class: 'od-icon', viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  if (size) svg.style.setProperty('--od-icon-size', size + 'px');
  for (const [tag, attrs] of RS_ICONS[name] || RS_ICONS.info) svg.append(rsSvgEl(tag, attrs));
  return svg;
}

function rsBrandMark() {
  const svg = rsSvgEl('svg', { class: 'brand-mark', viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' });
  svg.append(
    rsSvgEl('rect', { x: '2', y: '2', width: '20', height: '20', rx: '5', fill: 'var(--brand-bg)' }),
    rsSvgEl('path', { d: 'M7 8h10M7 12h7M7 16h5', stroke: 'var(--brand-fg)', 'stroke-width': '1.7', 'stroke-linecap': 'round' }),
    rsSvgEl('circle', { cx: '16.5', cy: '15.5', r: '2.2', fill: 'var(--brand-dot)' }),
  );
  return svg;
}

function rsScrollIntoContainer(container, target, options) {
  if (!container || !target) return;
  const opts = options || {};
  const block = opts.block || 'center';
  const behavior = opts.behavior || 'auto';
  const cRect = container.getBoundingClientRect();
  const tRect = target.getBoundingClientRect();
  let nextTop = container.scrollTop;
  if (block === 'start') nextTop += (tRect.top - cRect.top) - 16;
  else if (block === 'nearest') {
    if (tRect.top < cRect.top + 8) nextTop += (tRect.top - cRect.top) - 12;
    else if (tRect.bottom > cRect.bottom - 8) nextTop += (tRect.bottom - cRect.bottom) + 12;
  } else {
    nextTop += (tRect.top - cRect.top) - (cRect.height / 2 - tRect.height / 2);
  }
  const maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
  container.scrollTo({ top: Math.max(0, Math.min(maxTop, nextTop)), behavior });
}

function rsClampPopup(left, top, width, height) {
  const pad = 12;
  const maxLeft = Math.max(pad, window.innerWidth - width - pad);
  const maxTop = Math.max(pad, window.innerHeight - height - pad);
  return {
    left: Math.max(pad, Math.min(left, maxLeft)),
    top: Math.max(pad, Math.min(top, maxTop)),
  };
}

function rsCopyText(text, onDone) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => onDone && onDone(true), () => onDone && onDone(false));
  } else if (onDone) {
    onDone(false);
  }
}

function rsLoadSavedTheme() {
  try {
    const saved = window.localStorage.getItem(RS_THEME_KEY);
    if (saved && Object.prototype.hasOwnProperty.call(RS_THEME_MAP, saved)) return saved;
  } catch { /* Graceful fallback when storage is blocked. */ }
  return 'warm';
}

function rsInitThemeSwitcher(mount) {
  let currentTheme = rsLoadSavedTheme();
  const wrap = document.createElement('div');
  wrap.className = 'theme-wrap';
  wrap.id = 'themeWrap';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'theme-btn';
  btn.id = 'themeMenuBtn';
  btn.setAttribute('aria-haspopup', 'true');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'themeMenu');
  btn.title = '切换界面主题风格';

  const currentSwatch = document.createElement('span');
  currentSwatch.className = 'swatch-strip';
  currentSwatch.id = 'themeCurrentSwatch';
  currentSwatch.setAttribute('aria-hidden', 'true');
  const currentDots = [1, 2, 3, 4].map((idx) => {
    const dot = document.createElement('span');
    dot.className = 'swatch-dot';
    dot.style.background = `var(--swatch-warm-${idx})`;
    currentSwatch.append(dot);
    return dot;
  });

  const labelWrap = document.createElement('span');
  labelWrap.className = 'hide-narrow';
  labelWrap.append(document.createTextNode('主题：'));
  const currentLabel = document.createElement('span');
  currentLabel.id = 'themeCurrentLabel';
  currentLabel.textContent = RS_THEME_MAP.warm.label;
  labelWrap.append(currentLabel);

  btn.append(currentSwatch, labelWrap, rsIcon('chevDown', 12));

  const menu = document.createElement('div');
  menu.className = 'theme-menu';
  menu.id = 'themeMenu';
  menu.hidden = true;
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', '选择主题风格');

  const optionButtons = RS_THEMES.map((theme) => {
    const opt = document.createElement('button');
    opt.type = 'button';
    opt.className = 'theme-opt';
    opt.dataset.themeOpt = theme.id;
    opt.setAttribute('aria-pressed', 'false');

    const main = document.createElement('span');
    main.className = 'theme-opt-main';
    const nameEl = document.createElement('span');
    nameEl.className = 'theme-opt-name';
    nameEl.textContent = theme.label;
    const tagEl = document.createElement('span');
    tagEl.className = 'theme-opt-tag';
    tagEl.textContent = theme.tag;
    main.append(nameEl, tagEl);

    const right = document.createElement('span');
    right.className = 'theme-opt-right';
    const strip = document.createElement('span');
    strip.className = 'swatch-strip is-lg';
    strip.setAttribute('aria-hidden', 'true');
    for (let idx = 1; idx <= 4; idx += 1) {
      const dot = document.createElement('span');
      dot.className = 'swatch-dot';
      dot.style.background = `var(--swatch-${theme.id}-${idx})`;
      strip.append(dot);
    }
    const check = document.createElement('span');
    check.className = 'theme-check';
    check.setAttribute('aria-hidden', 'true');
    check.append(rsIcon('check', 13));
    right.append(strip, check);

    opt.append(main, right);
    menu.append(opt);
    return opt;
  });

  wrap.append(btn, menu);
  if (mount) mount.replaceChildren(wrap);

  function applyTheme(themeId, persist) {
    const next = Object.prototype.hasOwnProperty.call(RS_THEME_MAP, themeId) ? themeId : 'warm';
    currentTheme = next;
    if (next === 'warm') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', next);
    currentLabel.textContent = RS_THEME_MAP[next].label;
    currentDots.forEach((dot, idx) => { dot.style.background = `var(--swatch-${next}-${idx + 1})`; });
    optionButtons.forEach((opt) => opt.setAttribute('aria-pressed', String(opt.dataset.themeOpt === next)));
    if (persist !== false) {
      try { window.localStorage.setItem(RS_THEME_KEY, next); } catch { /* Ignore storage errors. */ }
    }
    return next;
  }

  function closeMenu(returnFocus) {
    if (menu.hidden) return;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (returnFocus) btn.focus();
  }

  function openMenu(focusActive) {
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    if (focusActive) {
      const active = optionButtons.find((opt) => opt.dataset.themeOpt === currentTheme) || optionButtons[0];
      if (active) active.focus();
    }
  }

  btn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (menu.hidden) openMenu(false); else closeMenu(false);
  });
  btn.addEventListener('keydown', (event) => {
    if ((event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') && menu.hidden) {
      event.preventDefault();
      openMenu(true);
    }
  });
  menu.addEventListener('click', (event) => {
    const opt = event.target.closest('[data-theme-opt]');
    if (!opt) return;
    applyTheme(opt.dataset.themeOpt, true);
    closeMenu(false);
  });
  menu.addEventListener('keydown', (event) => {
    const idx = optionButtons.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') { event.preventDefault(); optionButtons[(idx + 1 + optionButtons.length) % optionButtons.length].focus(); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); optionButtons[(idx - 1 + optionButtons.length) % optionButtons.length].focus(); }
    else if (event.key === 'Home') { event.preventDefault(); optionButtons[0].focus(); }
    else if (event.key === 'End') { event.preventDefault(); optionButtons[optionButtons.length - 1].focus(); }
    else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeMenu(true); }
    else if (event.key === 'Tab') closeMenu(false);
  });
  document.addEventListener('mousedown', (event) => {
    if (!menu.hidden && !wrap.contains(event.target)) closeMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) { event.preventDefault(); closeMenu(true); }
  });

  applyTheme(currentTheme, false);
  return { applyTheme, closeMenu, getTheme: () => currentTheme };
}
