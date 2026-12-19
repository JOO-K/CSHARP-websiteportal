// The phone page (post.html): make a dating profile without walking into the room. Take or choose a photo, frame it, type
// the four lines; the print is drawn by the room's own booth.js, sent to the same archive (slay_profiles), and given the next
// free spot on the walls of the alley's dead end (slots.js). After that the page is the singles listings, sized for a phone:
// the same people, descriptions and replies as the laptop in the room (laptop.js).
import { draw } from './booth.js';
import { visitor, PEOPLE, PHOTO, portrait } from './laptop.js';
import { SLOTS } from './slots.js';

const API = 'https://msxbtpnpioqtypkfyzhm.supabase.co/rest/v1/slay_profiles', KEY = 'sb_publishable_jPR6r7DVZTNMv_KPesf8uw_urETvpwt';
const rest = (q, opt = {}) => fetch(API + q, { ...opt, headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
const $ = id => document.getElementById(id), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clean = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
const PW = 480, PH = 600, cv = $('cv'), g = cv.getContext('2d'), src = document.createElement('canvas'); src.width = PW; src.height = PH;
const S = { img: null, zoom: 1, ox: 0, oy: 0, busy: false, mine: 0 };
const fields = () => ({ name: clean($('name').value, 14), age: clean($('age').value.replace(/\D/g, ''), 3), job: clean($('job').value, 26), likes: clean($('likes').value, 60) });
const say = t => { $('msg').textContent = t || ''; };

// ---------------------------------------------------------------------------------------------- the picture
function paint() {
  if (S.img) {
    const w = S.img.width, h = S.img.height, k = Math.max(PW / w, PH / h) * S.zoom, dw = w * k, dh = h * k;
    S.ox = Math.max(-(dw - PW) / 2, Math.min((dw - PW) / 2, S.ox)); S.oy = Math.max(-(dh - PH) / 2, Math.min((dh - PH) / 2, S.oy));   // never show past the photo's edge
    const c = src.getContext('2d'); c.fillStyle = '#cfe2df'; c.fillRect(0, 0, PW, PH); c.drawImage(S.img, (PW - dw) / 2 + S.ox, (PH - dh) / 2 + S.oy, dw, dh);
  }
  draw(g, S.img ? src : null, fields(), {});
  $('hint').textContent = S.img ? 'Drag to move it' : 'Your photo goes here';
}
async function take(file) {
  if (!file) return; say('');
  try {
    let im; try { im = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(file); }); }
    // phones hand over 12-megapixel pictures: keep a copy no bigger than we can use, so dragging stays smooth
    const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    S.img = c; S.zoom = 1; S.ox = S.oy = 0; $('zoom').value = 1; $('zoomRow').hidden = false; paint();
  } catch (e) { say('That picture would not open. Try another one.'); }
}
$('cam').addEventListener('change', e => { take(e.target.files[0]); e.target.value = ''; });
$('lib').addEventListener('change', e => { take(e.target.files[0]); e.target.value = ''; });
$('zoom').addEventListener('input', e => { S.zoom = +e.target.value; paint(); });
{ let drag = null; const shot = cv.parentElement;
  shot.addEventListener('pointerdown', e => { if (!S.img) return; drag = { x: e.clientX, y: e.clientY, ox: S.ox, oy: S.oy }; shot.setPointerCapture(e.pointerId); });
  shot.addEventListener('pointermove', e => { if (!drag) return; const k = PW / cv.clientWidth; S.ox = drag.ox + (e.clientX - drag.x) * k; S.oy = drag.oy + (e.clientY - drag.y) * k; paint(); });
  const end = () => { drag = null; }; shot.addEventListener('pointerup', end); shot.addEventListener('pointercancel', end); }
['name', 'age', 'job', 'likes'].forEach(id => $(id).addEventListener('input', paint));

// ---------------------------------------------------------------------------------------------- posting it
// the next free spot on the alley's walls: the first one in slots.js with no poster already within arm's reach of it
async function spot() {
  let taken = []; try { const r = await rest('?select=p&order=id.desc&limit=300'); if (r.ok) taken = (await r.json()).map(v => v.p).filter(Array.isArray); } catch (e) {}
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.45;
  let s = SLOTS.find(q => !taken.some(p => near(p, q.p)));
  if (!s) { const q = SLOTS[Math.floor(Math.random() * SLOTS.length)]; s = { p: [q.p[0], q.p[1] + (Math.random() - 0.5) * 0.3, q.p[2]], n: q.n }; }      // the walls are full: go over an old one
  const r = (Math.random() - 0.5) * 0.14, x = [s.n[2], 0, -s.n[0]];                                   // a little crooked, like everything else taped up
  const p = s.p.slice(); p[0] += x[0] * (Math.random() - 0.5) * 0.04; p[2] += x[2] * (Math.random() - 0.5) * 0.04;
  return { p, n: s.n, u: [x[0] * Math.sin(r), Math.cos(r), x[2] * Math.sin(r)] };
}
$('form').addEventListener('submit', async e => {
  e.preventDefault(); if (S.busy) return;
  const f = fields();
  if (!S.img) return say('Add a photo first.');
  if (!f.name) { say('Your first name goes on it.'); $('name').focus(); return; }
  if (f.age && (+f.age < 18)) { say('Profiles are for people 18 and over.'); $('age').focus(); return; }
  if (f.age && +f.age > 160) f.age = '160';
  S.busy = true; $('go').disabled = true; say('Posting…');
  try {
    try { if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load('29px Marcellus'), new Promise(r => setTimeout(r, 1500))]); } catch (x) {}
    const big = document.createElement('canvas'); big.width = PW; big.height = PH; paint(); draw(big.getContext('2d'), src, f, {});
    const out = document.createElement('canvas'); out.width = PW * 0.8; out.height = PH * 0.8; const og = out.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(big, 0, 0, out.width, out.height);
    let img = out.toDataURL('image/jpeg', 0.66); if (img.length > 86000) img = out.toDataURL('image/jpeg', 0.45); if (img.length > 89000) img = out.toDataURL('image/jpeg', 0.3);
    const at = await spot();
    const r = await rest('', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ img, name: f.name, age: +f.age || null, job: f.job, likes: f.likes, p: at.p, n: at.n, u: at.u }) });
    if (!r.ok) throw new Error('refused ' + r.status);
    const row = (await r.json())[0] || {}; S.mine = row.id || -1;
    try { localStorage.setItem('sdweb:slaymine', String(S.mine)); } catch (x) {}
    say(''); list = null; location.hash = '#/singles/me';
  } catch (x) { say('It did not go through. Check your signal and try again.'); }
  S.busy = false; $('go').disabled = false;
});

// ---------------------------------------------------------------------------------------------- the singles page
let list = null;
async function people() {
  if (list) return list;
  let rows = []; try { const r = await rest('?select=id,img,name,age,job,likes&order=id.desc&limit=48'); if (r.ok) rows = (await r.json()).filter(v => v && typeof v.img === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.img)); } catch (e) {}
  list = rows.map((v, i) => Object.assign(visitor(v, i), { id: v.id })).concat(PEOPLE); return list;
}
const pic = p => p.src || PHOTO(p.f);
async function singles(which) {
  const el = $('singles'); el.innerHTML = '<p class="g">Loading the listings…</p>';
  const all = await people(); let i = which === 'me' ? all.findIndex(p => p.id && p.id === S.mine) : /^\d+$/.test(which || '') ? +which : -1;
  if (which === 'me' && i < 0) i = 0;
  const top = '<p><a href="#/singles">stl singles connection</a> &gt; personals &nbsp; <a href="#/">post yours</a></p><hr>';
  if (i >= 0 && all[i]) {
    const p = all[i], pid = p.pid || 85000 + i * 137;
    el.innerHTML = (which === 'me' ? '<p class="ok">You are up. Your poster is on the wall in the alley, and this is your listing.</p>' : '') + top +
      `<h2>${esc(p.t)} - ${esc(p.a)} (${esc(p.loc)})</h2><p class="g">PostingID: ${pid} &nbsp; Date: 1985-${String(p.d || 'Jun 15').replace('Jun ', '06-')}</p>
      <span class="ph"><img src="${pic(p)}" alt="${esc(p.n)}"></span><p><b>${esc(String(p.n).toUpperCase())}</b></p>${(p.b || []).map(t => `<p>${esc(t)}</p>`).join('')}${[].concat(p.bio || []).map(t => `<p>${esc(t)}</p>`).join('')}
      <h4>replies (${(p.r || []).length})</h4>${(p.r || []).map(([n, gd, loc, t, hx]) => `<div class="rep"><img src="${portrait(n, Object.assign({ g: gd }, hx))}" alt="drawn portrait"><div><b>${esc(n)}</b> <span class="g">(${esc(loc)})</span><p>${esc(t)}</p></div></div>`).join('')}
      <p><a href="#/singles">back to the listings</a></p>`;
  } else {
    el.innerHTML = top + `<h3>personals (${all.length})</h3>` + all.map((p, k) => `<a class="it" href="#/singles/${k}"><img loading="lazy" src="${pic(p)}" alt=""><span><b>${esc(p.n)}</b>, ${esc(p.a)}${p.id && p.id === S.mine ? ' <span class="new">you</span>' : ''}<br>${esc(p.t)}<br><span class="g">${esc(p.loc)}</span></span></a>`).join('') +
      '<hr><p class="g" style="text-align:center">parody page. The first photos are from a staged dating-tape photo series; visitors add their own; the descriptions and the replies (and their drawn pictures) are made up by the machine.</p>';
  }
  scrollTo(0, 0);
}
function route() {
  const m = location.hash.match(/^#\/singles(?:\/(.+))?$/);
  $('make').hidden = !!m; $('singles').hidden = !m; document.body.style.background = m ? '#fff' : '';
  if (m) singles(m[1]); else { paint(); scrollTo(0, 0); }
}
try { S.mine = +localStorage.getItem('sdweb:slaymine') || 0; } catch (e) {}
addEventListener('hashchange', route); route();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!$('make').hidden) paint(); });
