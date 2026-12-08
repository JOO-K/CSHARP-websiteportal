/* ============================================================================
   Spindeck proto — Info-box Typography Controls (DEV TOOL)
   ----------------------------------------------------------------------------
   Floating panel to live-tweak the review info box (artist · album · year line
   and the score / reviews line): font size / weight / tracking / family, plus
   X-Y position and spacing of each text line. Changes apply through one injected
   <style> that stacks over bento.css. Dial it in, hit "Copy CSS", paste into the
   "Spindeck website override" block of bento.css to make it permanent.

   Open it with the "Dev" button next to Log in. Drag the panel by its header.
   Remove entirely by deleting the <script src="typo-controls.js"> in index.html.
   ============================================================================ */
(function () {
  'use strict';

  var SCOPE = '.sd-live-bento .s-home-v3--review';

  var TARGETS = [
    { key: 'artist', label: 'Artist',  sel: '.v3-blue-artist' },
    { key: 'album',  label: 'Album',   sel: '.v3-blue-album'  },
    { key: 'date',   label: 'Year',    sel: '.v3-blue-date'   },
    { key: 'score',  label: 'Score',   sel: '.v3-blue-score'  },
    { key: 'count',  label: 'Reviews', sel: '.v3-blue-count'  }
  ];

  var PROPS = [
    { key: 'fontSize',      css: 'font-size',      label: 'size',     unit: 'px', min: 6,   max: 40,  step: 0.5 },
    { key: 'fontWeight',    css: 'font-weight',    label: 'weight',   unit: '',   min: 100, max: 900, step: 100 },
    { key: 'letterSpacing', css: 'letter-spacing', label: 'tracking', unit: 'px', min: -3,  max: 8,   step: 0.1 }
  ];

  // Position / spacing of the two text lines (applied as transforms + gap).
  var LAYOUT = [
    { key: 'infoX', label: 'info · X',   min: -80, max: 80,  step: 1 },
    { key: 'infoY', label: 'info · Y',   min: -60, max: 60,  step: 1 },
    { key: 'gap',   label: 'info gap',   min: 0,   max: 24,  step: 0.5 },
    { key: 'scoreX', label: 'score · X', min: -80, max: 80,  step: 1 },
    { key: 'scoreY', label: 'score · Y', min: -60, max: 60,  step: 1 },
    { key: 'sgap',   label: 'score top', min: -20, max: 40,  step: 0.5 }
  ];

  var FAMILIES = [
    { label: 'DM Sans (default)', value: "'DM Sans', system-ui, sans-serif" },
    { label: 'SUSE Mono',         value: "'SUSE Mono', monospace" },
    { label: 'Space Mono',        value: "'Space Mono', monospace" },
    { label: 'Serif (Georgia)',   value: "Georgia, 'Times New Roman', serif" },
    { label: 'System UI',         value: "system-ui, -apple-system, sans-serif" }
  ];

  var FALLBACK = {
    artist: { fontSize: 14,  fontWeight: 700, letterSpacing: 0 },
    album:  { fontSize: 15,  fontWeight: 400, letterSpacing: 0 },
    date:   { fontSize: 10.5, fontWeight: 400, letterSpacing: 0 },
    score:  { fontSize: 12,  fontWeight: 800, letterSpacing: 0 },
    count:  { fontSize: 9.5, fontWeight: 400, letterSpacing: 0.2 }
  };

  var values = {};
  var layout = { infoX: 7, infoY: 8, gap: 4, scoreX: 7, scoreY: 8, sgap: 7 };
  var family = '';
  var styleEl, panel, inited = false;

  function round1(n) { return Math.round(parseFloat(n) * 10) / 10; }

  function readInitial() {
    TARGETS.forEach(function (t) {
      values[t.key] = {};
      var el = document.querySelector(SCOPE + ' ' + t.sel);
      var cs = el ? getComputedStyle(el) : null;
      PROPS.forEach(function (p) {
        var v;
        if (cs) {
          if (p.key === 'letterSpacing') v = cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing) || 0;
          else v = parseFloat(cs[p.key]) || FALLBACK[t.key][p.key];
        } else v = FALLBACK[t.key][p.key];
        values[t.key][p.key] = round1(v);
      });
    });
    var infoEl = document.querySelector(SCOPE + ' .v3-blue-info-row');
    if (infoEl) layout.gap = round1(parseFloat(getComputedStyle(infoEl).gap) || 4);
  }

  function buildCSS() {
    var out = [];
    TARGETS.forEach(function (t) {
      var decls = PROPS.map(function (p) { return '  ' + p.css + ': ' + values[t.key][p.key] + p.unit + ';'; }).join('\n');
      out.push(SCOPE + ' ' + t.sel + ' {\n' + decls + '\n}');
    });
    out.push(SCOPE + ' .v3-blue-info-row {\n  transform: translate(' + layout.infoX + 'px, ' + layout.infoY + 'px);\n  gap: ' + layout.gap + 'px;\n}');
    out.push(SCOPE + ' .v3-blue-stars-row {\n  transform: translate(' + layout.scoreX + 'px, ' + layout.scoreY + 'px);\n  margin-top: ' + layout.sgap + 'px;\n}');
    if (family) out.push(SCOPE + ' .v3-blue-info-row,\n' + SCOPE + ' .v3-blue-stars-row {\n  font-family: ' + family + ';\n}');
    return out.join('\n');
  }

  function apply() {
    if (!styleEl) { styleEl = document.createElement('style'); styleEl.id = 'sd-typo-live'; document.head.appendChild(styleEl); }
    styleEl.textContent = buildCSS();
  }

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  // slider + typeable number, kept in sync; onChange(newValue)
  function control(cfg, val, onChange) {
    var row = el('div', 'sd-typo-row');
    row.appendChild(el('span', 'sd-typo-k', cfg.label));
    var rng = el('input', 'sd-typo-rng'); rng.type = 'range';
    rng.min = cfg.min; rng.max = cfg.max; rng.step = cfg.step; rng.value = val;
    var num = el('input', 'sd-typo-num'); num.type = 'number';
    num.step = cfg.step; num.value = val;
    function push(v, from) {
      v = parseFloat(v); if (isNaN(v)) return;
      if (from !== 'rng') rng.value = v;
      if (from !== 'num') num.value = v;
      onChange(v);
    }
    rng.addEventListener('input', function () { push(rng.value, 'rng'); });
    num.addEventListener('input', function () { push(num.value, 'num'); });
    row.appendChild(rng); row.appendChild(num);
    return row;
  }

  function build() {
    if (inited) return; inited = true;
    readInitial(); apply(); injectStyle();

    panel = el('div', 'sd-typo'); panel.id = 'sdTypo'; panel.style.display = 'none';

    var head = el('div', 'sd-typo-head');
    head.appendChild(el('span', 'sd-typo-title', 'Info-box type'));
    var btnCopy = el('button', 'sd-typo-copy', 'Copy CSS');
    var btnHide = el('button', 'sd-typo-x', '✕');
    head.appendChild(btnCopy); head.appendChild(btnHide);
    panel.appendChild(head);

    var body = el('div', 'sd-typo-body');

    var famRow = el('div', 'sd-typo-fam');
    famRow.appendChild(el('label', 'sd-typo-flabel', 'family'));
    var sel = el('select', 'sd-typo-select');
    sel.appendChild(new Option('— keep as-is —', ''));
    FAMILIES.forEach(function (f) { sel.appendChild(new Option(f.label, f.value)); });
    sel.addEventListener('change', function () { family = sel.value; apply(); });
    famRow.appendChild(sel);
    body.appendChild(famRow);

    // position / spacing
    var lgrp = el('div', 'sd-typo-grp');
    lgrp.appendChild(el('div', 'sd-typo-gh', 'Position & spacing'));
    LAYOUT.forEach(function (cfg) {
      lgrp.appendChild(control(cfg, layout[cfg.key], function (v) { layout[cfg.key] = v; apply(); }));
    });
    body.appendChild(lgrp);

    // per-target type
    TARGETS.forEach(function (t) {
      var grp = el('div', 'sd-typo-grp');
      grp.appendChild(el('div', 'sd-typo-gh', t.label));
      PROPS.forEach(function (p) {
        var cfg = { label: p.label, min: p.min, max: p.max, step: p.step };
        grp.appendChild(control(cfg, values[t.key][p.key], function (v) { values[t.key][p.key] = v; apply(); }));
      });
      body.appendChild(grp);
    });

    panel.appendChild(body);
    document.body.appendChild(panel);

    btnHide.addEventListener('click', function () { panel.style.display = 'none'; });
    btnCopy.addEventListener('click', function () {
      var css = buildCSS();
      var done = function () { btnCopy.textContent = 'Copied!'; setTimeout(function () { btnCopy.textContent = 'Copy CSS'; }, 1200); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(css).then(done, done);
      else { console.log('[typo-controls] CSS:\n' + css); done(); }
    });

    makeDraggable(panel, head);
    addDevButton();
  }

  function makeDraggable(pnl, handle) {
    var dragging = false, ox = 0, oy = 0;
    handle.style.cursor = 'move';
    handle.addEventListener('pointerdown', function (e) {
      if (e.target.tagName === 'BUTTON') return;          // don't drag when hitting Copy / ✕
      dragging = true;
      var r = pnl.getBoundingClientRect();
      pnl.style.left = r.left + 'px'; pnl.style.top = r.top + 'px';
      pnl.style.right = 'auto'; pnl.style.bottom = 'auto';
      ox = e.clientX - r.left; oy = e.clientY - r.top;
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      pnl.style.left = Math.max(0, e.clientX - ox) + 'px';
      pnl.style.top = Math.max(0, e.clientY - oy) + 'px';
    });
    handle.addEventListener('pointerup', function (e) { dragging = false; try { handle.releasePointerCapture(e.pointerId); } catch (_) {} });
  }

  function addDevButton() {
    var host = document.querySelector('.chrome-right') || document.querySelector('.chrome') || document.body;
    if (document.getElementById('sdDevBtn')) return;
    var btn = el('button', 'sd-dev-btn', 'Dev'); btn.id = 'sdDevBtn'; btn.title = 'Typography controls (dev)';
    btn.addEventListener('click', function () {
      panel.style.display = (panel.style.display === 'none') ? 'flex' : 'none';
    });
    host.insertBefore(btn, host.firstChild);
  }

  function injectStyle() {
    if (document.getElementById('sd-typo-css')) return;
    var s = el('style'); s.id = 'sd-typo-css';
    s.textContent = [
      '.sd-typo{position:fixed;left:16px;top:70px;z-index:99999;width:248px;max-height:82vh;',
      '  display:flex;flex-direction:column;background:#14141a;color:#e8e2d6;',
      '  border:1px solid rgba(255,255,255,0.09);border-radius:12px;',
      '  box-shadow:0 10px 34px rgba(0,0,0,0.5);font-family:"DM Sans",system-ui,sans-serif;font-size:11px;overflow:hidden;}',
      '.sd-typo-head{display:flex;align-items:center;gap:6px;padding:8px 10px;',
      '  border-bottom:1px solid rgba(255,255,255,0.08);background:rgba(255,255,255,0.04);user-select:none;}',
      '.sd-typo-title{flex:1;font-weight:700;letter-spacing:0.3px;font-size:11px;}',
      '.sd-typo-copy{background:#e8a83c;color:#1a1208;border:none;border-radius:6px;padding:3px 8px;font-size:10px;font-weight:700;cursor:pointer;font-family:inherit;}',
      '.sd-typo-copy:hover{filter:brightness(1.08);}',
      '.sd-typo-x{background:none;border:none;color:rgba(232,226,214,0.6);cursor:pointer;font-size:13px;line-height:1;padding:2px 4px;}',
      '.sd-typo-x:hover{color:#e8e2d6;}',
      '.sd-typo-body{padding:8px 10px 12px;overflow-y:auto;scrollbar-width:thin;}',
      '.sd-typo-fam{display:flex;align-items:center;gap:6px;margin-bottom:10px;}',
      '.sd-typo-flabel{width:60px;color:rgba(232,226,214,0.5);font-size:10px;}',
      '.sd-typo-select{flex:1;background:#0e0e13;color:#e8e2d6;border:1px solid rgba(255,255,255,0.12);border-radius:6px;padding:3px 6px;font-size:10px;font-family:inherit;}',
      '.sd-typo-grp{margin-bottom:10px;}',
      '.sd-typo-gh{font-weight:700;font-size:10px;color:#e8a83c;margin:2px 0 5px;letter-spacing:0.3px;}',
      '.sd-typo-row{display:flex;align-items:center;gap:7px;margin:4px 0;}',
      '.sd-typo-k{width:56px;color:rgba(232,226,214,0.55);font-size:10px;flex-shrink:0;}',
      '.sd-typo-rng{flex:1;accent-color:#e8a83c;height:14px;min-width:0;}',
      '.sd-typo-num{width:50px;flex-shrink:0;background:#0e0e13;color:#e8e2d6;border:1px solid rgba(255,255,255,0.14);',
      '  border-radius:5px;padding:2px 5px;font-family:"SUSE Mono",monospace;font-size:10px;text-align:right;}',
      '.sd-typo-num:focus{outline:1px solid #e8a83c;}',
      '.sd-dev-btn{background:none;border:1px solid rgba(232,226,214,0.28);color:rgba(232,226,214,0.7);',
      '  border-radius:999px;padding:6px 14px;font-size:12px;font-family:inherit;cursor:pointer;margin-right:12px;letter-spacing:0.4px;}',
      '.sd-dev-btn:hover{border-color:#e8a83c;color:#e8a83c;}'
    ].join('');
    document.head.appendChild(s);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(build, 400); });
  else setTimeout(build, 400);
})();
