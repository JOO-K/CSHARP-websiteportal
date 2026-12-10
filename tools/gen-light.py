"""LIGHT MODE generator (12-09, Eric: "light mode needs work — we did it on mobile, bring that over").

Reads web/desk.css and writes web/light.css: for every rule that paints with a dark-mode-only colour
(white-alpha surfaces, warm-ink alphas, the near-black panels, black field washes, gold) it emits the
same selector under LIGHT with the app's light palette (csharpdeveloper light.css / sd-theme-light):
page #e4ddd0, card #d8d0c1, raised surface #eee8dd, ink #1a1208, accent DODGER BLUE #1e90ff.

LIGHT = html[data-mode=light], no marketing theme, and NOT Discover (body[data-page=discover]) —
Discover stays dark like Swipe does in the app. Theme / marketing / Discover selectors are skipped.
Hand-written fixes live in HAND below (appended last, so they win).

Run:  python tools/gen-light.py      (after any colour change in desk.css)
"""
import re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'web' / 'desk.css'
OUT = ROOT / 'web' / 'light.css'

L = 'html[data-mode="light"]:is(:not([data-theme]), [data-theme=""]) body:not([data-page="discover"])'
SKIP_SEL = re.compile(r'data-theme|\.nj-|#mkt|\.mk-|\.mk\b|\.mr-|\.bu-|\.ae-|\.tp-|\.sw\b|\.sw-|\.dk-svg|\.disc\b|\.disc\.|\.cd\b|\.cd-|\.ap-bg|::-webkit-scrollbar|\.vs-|\.lg-hl|\.ap-cdplay|\.tile-play|\.ad-|\.gad|html\b(?!\[data-mode)|^body|:root|\.ra-tile--viral|\.svc-ico|\.lg-opt--|\.ap-tip|\.dk-|\.dk\b')
PROPS = re.compile(r'^(background(-color|-image)?|border(-(top|right|bottom|left))?(-color)?|color|box-shadow|outline(-color)?|caret-color)$')

def a(x): return float(x)
def ink(al): return f'rgba(26,18,8,{round(min(1, al), 3)})'

DARK_HEX = {   # near-black panels → the app's light surfaces
    '#111116': '#e4ddd0', '#16161c': '#e4ddd0', '#121214': '#e4ddd0', '#0a0a0e': '#e4ddd0',
    '#1a1a22': '#eee8dd', '#22222c': '#e0d9cb', '#141418': '#eee8dd', '#1c1c22': '#e0d9cb',
    '#1f1f25': '#d8d0c1', '#26262b': '#d8d0c1', '#2a2a32': '#d8d1c2', '#1a1a1f': '#d8d0c1',
}

def conv_value(prop, v):
    o = v
    # warm-ink / white alphas → ink alphas
    v = re.sub(r'rgba\(\s*232\s*,\s*226\s*,\s*214\s*,\s*([\d.]+)\s*\)', lambda m: ink(a(m.group(1))), v)
    v = re.sub(r'rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([\d.]+)\s*\)', lambda m: ink(a(m.group(1)) * 0.9), v)
    if prop.startswith('background') or prop.startswith('border'):
        # black field washes → a faint ink field (gradients with many stops are masks/fades: leave them)
        if v.count('rgba(0,0,0') <= 2:
            v = re.sub(r'rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*([\d.]+)\s*\)', lambda m: ink(min(.1, a(m.group(1)) * 0.25)), v)
    if prop == 'box-shadow':
        v = re.sub(r'rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*([\d.]+)\s*\)', lambda m: f'rgba(60,40,10,{round(a(m.group(1)) * 0.32, 3)})', v)
    for k, nv in DARK_HEX.items():
        v = re.sub(re.escape(k) + r'\b', nv, v, flags=re.I)
    v = re.sub(r'#e8a83c\b', '#1e90ff', v, flags=re.I)
    if prop == 'color':
        v = re.sub(r'#(f0f0f0|f2f2f2|ececec)\b', '#1a1208', v, flags=re.I)
    return v if v != o else None

def split_sel(s):
    out, depth, cur = [], 0, ''
    for ch in s:
        if ch == '(': depth += 1
        if ch == ')': depth -= 1
        if ch == ',' and depth == 0: out.append(cur); cur = ''
        else: cur += ch
    out.append(cur)
    return [x.strip() for x in out if x.strip()]

def decls(body):
    res, depth, cur = [], 0, ''
    for ch in body:
        if ch == '(': depth += 1
        if ch == ')': depth -= 1
        if ch == ';' and depth == 0: res.append(cur); cur = ''
        else: cur += ch
    if cur.strip(): res.append(cur)
    return res

def walk(css):
    """yield (media, selector, body) for plain rules; media '' at top level"""
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    i, n = 0, len(css)
    stack = []
    while i < n:
        j = css.find('{', i)
        if j < 0: break
        head = css[i:j].strip()
        if head.startswith('@media'):
            k = j + 1; depth = 1
            while depth:
                if css[k] == '{': depth += 1
                elif css[k] == '}': depth -= 1
                k += 1
            for m, s, b in walk(css[j + 1:k - 1]): yield head, s, b
            i = k; continue
        k = j + 1; depth = 1
        while depth:
            if css[k] == '{': depth += 1
            elif css[k] == '}': depth -= 1
            k += 1
        body = css[j + 1:k - 1]
        if not head.startswith('@'): yield '', head, body
        i = k

HAND = r"""
/* ══ HAND-WRITTEN (tools/gen-light.py HAND) — after the generated block, so these win ══ */
html[data-mode="light"]:is(:not([data-theme]), [data-theme=""]):not(:has(body[data-page="discover"])) {
  background: #e4ddd0; color-scheme: light;
}
LIGHT {
  --bg: #e4ddd0; --panel: #eee8dd; --panel2: #e0d9cb;
  --ink: #1a1208; --ink2: rgba(26,18,8,.62); --ink3: rgba(26,18,8,.42); --line: rgba(26,18,8,.12);
  --disc-empty: rgba(26,18,8,.16);
  --gold: #1e90ff; --green: #2f9c5c; --np-accent: #1e90ff;
  background: #e4ddd0; color: #1a1208;
}
/* gold buttons were dark ink on gold → white on blue */
LIGHT :is(.tb-write, .btn-play, .tb-need button, .dm-compose button, .ra-fb:not(.on), .ra-n, .lg-chip.on, .dk-go, .pm-sw.on) { color: #fff; }
LIGHT .ra-ico { background: #1e90ff; color: #fff; }
/* cards / panels sit on the cream page as the app's card colour */
LIGHT :is(.ra-card, .dm-card, .lg-panel) { background: #d8d0c1; border-color: rgba(26,18,8,.08); }
/* the home deck is a picture-led bento: it keeps its dark look, like the app's bento in light */
LIGHT .dk-host { --bg: #111116; --panel: #1a1a22; --panel2: #22222c; --ink: #e8e2d6; --ink2: rgba(232,226,214,.66); --ink3: rgba(232,226,214,.38); --line: rgba(232,226,214,.1); --gold: #1e90ff; color: #e8e2d6; }
LIGHT :is(.dlg, .pm, .act, .dm-view, .tb-need, .hf-menu, .sr) { background: #eee8dd; }
LIGHT .layer-scrim { background: rgba(40,30,15,.32); }
/* Messages bubbles: theirs = card, yours = ink (the app's light DMs) */
LIGHT .dm-msg.them .dm-bub { background: #d8d0c1; color: #1a1208; }
LIGHT .dm-msg.me .dm-bub { background: #1a1208; color: #e4ddd0; }
LIGHT .dm-typing i { background: rgba(26,18,8,.4); }
/* the top bar's logo + any white-ink marks */
LIGHT .tb-brand, LIGHT #tbLogo { color: #1a1208; }
LIGHT img[src*="-white"] { filter: invert(1) brightness(.2) sepia(.4); }
/* the player pill floats on the page */
LIGHT .pb { background: rgba(238,232,221,.94); color: #1a1208; box-shadow: 0 14px 40px rgba(60,40,10,.18), 0 0 0 1px rgba(26,18,8,.08); }
/* album page: the blurred-cover glow reads too heavy on cream */
LIGHT .ap-bg { opacity: .22; }
LIGHT .ap::before, LIGHT .rp::before { opacity: .35; }
LIGHT .ap-rate { background: rgba(26,18,8,.05); border-color: rgba(26,18,8,.16); color: #1a1208; }
LIGHT .ap-rate.is-rated { border-color: #1e90ff; }
LIGHT .ap-rate-arc stop:nth-child(1), LIGHT .ap-rate-arc stop:nth-child(3) { stop-color: rgba(26,18,8,.45); }
LIGHT .ap-rate-arc stop:nth-child(2) { stop-color: #1e90ff; }
LIGHT .ap-rate-did { color: rgba(26,18,8,.65); }
LIGHT .hist i { background: color-mix(in srgb, #1e90ff 70%, transparent); }
/* references keep their own colours, darkened for paper */
LIGHT .sd-lyric { color: #b0700c; background: rgba(176,112,12,.12); }
LIGHT .sd-song { color: #d23a14; }
/* the review sheet's toggles: the app's light colours */
LIGHT .lg-opt--listened.on { color: #2563eb; border-color: rgba(37,99,235,.4); background: rgba(37,99,235,.1); }
LIGHT .lg-opt--later.on { color: #1e90ff; border-color: rgba(30,144,255,.4); background: rgba(30,144,255,.1); }
LIGHT .lg-opt--fav.on { color: #e0245e; border-color: rgba(224,36,94,.35); background: rgba(224,36,94,.08); }
LIGHT .lg-box { background: rgba(26,18,8,.05); }
LIGHT .lg-box .lg-text { caret-color: #1a1208; }
LIGHT .lg-box .lg-text::selection { background: rgba(30,144,255,.25); }
/* the CD's play overlay + the deck stay as drawn (pictures), only their frames lighten */
LIGHT .ap-cdw .cd { box-shadow: 0 14px 30px rgba(60,40,10,.25), 0 0 0 1px rgba(26,18,8,.1); }
/* the vinyl scrollbar's empty disc */
LIGHT .vs-thumb { filter: invert(.85) sepia(.3); }
/* footer */
LIGHT .ft { background: #e4ddd0; }
"""

W = ':where(' + L + ')'   # zero specificity: each re-emitted rule keeps its own weight

def main():
    # EVERY colour rule of desk.css is re-emitted IN ORDER under :where(LIGHT) — converted where it paints with a
    # dark-only colour, as written otherwise. Same specificity + same relative order = desk.css's own cascade,
    # repainted (a converted `.btn` can no longer beat the later `.btn-play`).
    css = SRC.read_text(encoding='utf-8')
    rules, nconv = [], 0
    for media, sel, body in walk(css):
        sels = [s for s in split_sel(sel) if not SKIP_SEL.search(s)]
        if not sels: continue
        new, changed = [], False
        for d in decls(body):
            if ':' not in d: continue
            p, v = d.split(':', 1); p = p.strip().lower(); v = v.strip()
            if not PROPS.match(p): continue
            nv = conv_value(p, v)
            # an INK-filled control (background: var(--ink)) wrote its label in near-black: on paper the ink is dark, so the label goes cream
            if p == 'color' and re.search(r'background:\s*var\(--ink\)', body) and v.strip().lower() in ('#111', '#111111', '#121214', 'var(--bg)'):
                nv = '#e4ddd0'
            # white TEXT straight on the page (no fill of its own) → ink; over pictures (rank badges) it stays white
            if p == 'color' and v.lower() in ('#fff', '#ffffff') and not re.search(r'background', body) and not re.search(r'tile-rank', sel):
                nv = 'var(--ink)'
            if nv: changed = True
            new.append(f'{p}: {nv or v}')
        if not new: continue
        nconv += changed
        r = ', '.join(f'{W} {s}' for s in sels) + ' { ' + '; '.join(new) + '; }'
        rules.append(f'{media} {{ {r} }}' if media else r)
    parts = ['/* GENERATED by tools/gen-light.py from desk.css — do not hand-edit above the HAND block; re-run the script. */']
    parts += rules
    parts.append(HAND.replace('LIGHT', L))
    OUT.write_text('\n'.join(parts) + '\n', encoding='utf-8', newline='\n')
    print('rules:', len(rules), 'converted:', nconv, '->', OUT)

main()
