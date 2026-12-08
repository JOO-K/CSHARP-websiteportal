/* ============================================================
   vendor-bento.js — regenerate the vendored bento from ../c-sharp.
   Run from the repo root:  node tools/vendor-bento.js
   Produces:
     • bento.css              — extracted .v3-* / .s-home-v3 / .hstar / .app-screen
                                 rules + all @keyframes; :root tokens rescoped to
                                 .s-home-v3 so they never touch the landing page.
     • tools/bento-partial.html — cleaned .v3-bento markup (handlers/menus stripped),
                                 for reference when re-inlining into index.html §02.
   Source of truth is the c-sharp app; edit the bento THERE, then re-run this.
   ============================================================ */
const fs = require('fs');
const path = require('path');

const CS   = path.resolve(__dirname, '..', '..', 'c-sharp');
const SITE = path.resolve(__dirname, '..');

// ---- 1. CSS -------------------------------------------------
(function css(){
  let css = fs.readFileSync(path.join(CS, 'app.css'), 'utf8');
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');            // strip comments (brace safety)
  const KEEP = /\.v3-|\.s-home-v3|\.hstar|\.app-screen/;

  const blocks = [];
  let depth = 0, start = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '{') depth++;
    else if (c === '}') { if (--depth === 0) { blocks.push(css.slice(start, i + 1)); start = i + 1; } }
  }

  const out = [
    '/* ============================================================',
    '   bento.css — VENDORED from ../c-sharp/app.css (do not hand-edit).',
    '   Regenerate with: node tools/vendor-bento.js',
    '   ============================================================ */',
    '',
  ];
  for (const raw of blocks) {
    const block = raw.trim();
    const at = block.indexOf('{');
    if (at === -1) continue;
    const sel = block.slice(0, at).trim();
    if (sel.startsWith('@keyframes') || sel.startsWith('@font-face')) { out.push(block); continue; }
    if (sel.startsWith('@media')) { if (KEEP.test(block)) out.push(block); continue; }
    if (sel === ':root') { out.push('.s-home-v3 {' + block.slice(at + 1, block.lastIndexOf('}')) + '}'); continue; }
    if (KEEP.test(sel)) out.push(block);
  }
  fs.writeFileSync(path.join(SITE, 'bento.css'), out.join('\n') + '\n');
  console.log('bento.css written');
})();

// ---- 2. HTML partial ---------------------------------------
(function html(){
  const src = fs.readFileSync(path.join(CS, 'screens.js'), 'utf8');
  const i = src.indexOf('<div class="v3-bento">');
  const j = src.indexOf('<!-- SCROLL:', i);
  let h = src.slice(i, j).replace(/\s*$/, '');
  h = h.replace(/<!-- Compact CD popup[\s\S]*?(?=<!-- Live corner button)/, '');   // drop CD menu
  h = h.replace(/<!-- Preview autoplay[\s\S]*?<\/button>\s*/, '');                 // drop preview btn
  h = h.replace(/\s+onclick="[^"]*"/g, '').replace(/\s+onmousedown="[^"]*"/g, ''); // strip app handlers
  h = h.replace(/\$\{halfStars\([^}]*\)\}/g, '<span class="v3-blue-stars"></span>'); // JS-fillable stars
  h = h.replace(/album-crystalcastles1\.png/g, 'album-tameimpala-currents.png');   // real site image
  fs.writeFileSync(path.join(SITE, 'tools', 'bento-partial.html'), h);
  console.log('tools/bento-partial.html written');
})();
