/* ═══════════════════════════════════════════════════════════════════════════
   Spindeck desktop — MESSAGES (12-09, Eric: "remember recent activity is dms —
   make that dms window larger, larger text, and make it look like the mobile").
   A desktop port of csharpdeveloper's dms.js, slid in from the right:
     INBOX   search · Recent activity row (music note + unseen count) · Messages
     THREAD  their face + name, bubbles (yours light, theirs dark), album cards
             that open the album page, composer; they "type" and answer once
     ACTIVITY  everything people did with YOUR reviews, BATCHED like the app:
             same kind + album inside Today / This week / Earlier = one card
             ("a, b and 3 others liked your review of X"), a viral reach card
     NEW     the pencil: pick a friend
   All MOCK and seeded (stable, never rolled). What you send is kept in
   localStorage sdweb:dms. Friends = the FRIEND_ACTIVITY users, faces SD.face.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  const SD = window.SD, esc = SD.esc, ICO = SD.ICO;
  const layer = document.getElementById('layer');

  /* ── store ── */
  let ST = SD.load('dms', null);
  if (!ST || typeof ST !== 'object') ST = {};
  ST.threads = ST.threads || {}; ST.read = ST.read || {}; ST.actSeen = ST.actSeen || 0;
  const save = () => SD.save('dms', ST);

  /* ── friends + seeded threads (the app's pools) ── */
  const friends = () => {
    const m = new Map();
    (window.FRIEND_ACTIVITY || []).forEach(f => { if (f && f.user) { if (!m.has(f.user)) m.set(f.user, []); m.get(f.user).push(f); } });
    return [...m].map(([user, acts]) => ({ user, acts }));
  };
  const rng = str => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
  const OPENERS = ['ok you NEED to hear this', 'have you listened to this yet', 'this one is for you', 'been on repeat all week', 'thought of you the second this came on', 'tell me this isnt the best thing ever'];
  const THEIRS = ['the second half is unreal', 'track 3 especially', 'lmk what you rate it', 'no skips honestly', 'saw your review btw, way too low haha', 'are you going to the show next month?', 'ok but the production on this', 'just wrote my review', 'what are you listening to rn', 'need new recs, go'];
  const MINE = ['ok adding it to listen later', 'omg yes', 'wait this is so good', 'giving it a proper listen tonight', 'i think i gave it a 4?', 'haha fair', 'send more', 'already obsessed', 'not my thing but i see it'];
  const REPLIES = ['haha yes', 'agreed 100%', 'ok wait i need to relisten now', 'lmao', 'you get it', 'adding that to my list', 'have you heard their older stuff?', 'ok rating it tonight', 'see this is why we\'re friends', 'hm hot take but ok'];
  const AGO = [3, 12, 40, 95, 180, 420, 900, 1600, 3000, 6000];
  const recOf = f => SD.archive.find(x => SD.norm(x.album) === SD.norm(f.album) && SD.norm(x.artist) === SD.norm(f.artist)) || SD.archive.find(x => SD.norm(x.album) === SD.norm(f.album));

  function seedThread(f, n) {
    const r = rng('dm:' + f.user), pick = a => a[Math.floor(r() * a.length)];
    const base = AGO[n % AGO.length] + Math.floor(r() * 20);
    const msgs = [], len = 2 + Math.floor(r() * 4);
    const act = f.acts[Math.floor(r() * Math.max(1, f.acts.length))], a = act && recOf(act);
    let t = base + len * 6;
    if (a && r() < 0.75) { msgs.push({ me: false, ago: t + 4, text: pick(OPENERS) }); msgs.push({ me: false, ago: t + 3, album: a.key, rating: act.rating || 0 }); }
    for (let i = 0; i < len; i++) { t -= 6; const mine = i % 2 === (r() < 0.5 ? 0 : 1); msgs.push({ me: mine, ago: Math.max(base, t), text: pick(mine ? MINE : THEIRS) }); }
    if (msgs.length && msgs[msgs.length - 1].me && n < 3) msgs.push({ me: false, ago: base, text: pick(THEIRS) });   // the newest few end on them → unread
    const now = Date.now();
    return msgs.map(m => ({ me: m.me, at: now - m.ago * 60000, text: m.text, album: m.album, rating: m.rating }));
  }
  function threadOf(user) {
    if (ST.threads[user]) return ST.threads[user];
    const fs = friends(), n = fs.findIndex(f => f.user === user);
    const seed = n < 0 ? [] : seedThread(fs[n], n);
    ST.threads[user] = seed;
    if (ST.read[user] == null) ST.read[user] = seed.length - (seed.length && !seed[seed.length - 1].me && n < 3 ? 1 : 0);
    save();
    return seed;
  }
  const unreadOf = u => Math.max(0, threadOf(u).length - (ST.read[u] || 0));

  /* ── RECENT ACTIVITY: what people did with your reviews, batched ── */
  const KIND_ICO = {
    like: '<svg viewBox="0 0 24 24"><path style="fill:currentColor;stroke:none" d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
    comment: '<svg viewBox="0 0 24 24"><path d="M20.5 11.6a8 8 0 0 1-8.6 8 9 9 0 0 1-3.2-.6L3.5 20.5l1.7-4.4a7.9 7.9 0 0 1-1.7-4.5 8 8 0 0 1 8.6-8 8 8 0 0 1 8.4 8Z"/></svg>',
    follow: '<svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="4"/><path d="M3 20a7 7 0 0 1 14 0M19 8v6M16 11h6"/></svg>',
    viral: '<svg viewBox="0 0 24 24"><path style="fill:currentColor;stroke:none" d="M12.5 2.5c.6 3.2-1 5-2.5 6.6C8.6 10.6 7 12.3 7 15a5 5 0 0 0 10 0c0-1.6-.6-3-1.4-4.1-.2 1.2-.9 2.1-1.9 2.4.6-2.9-.2-6.9-1.2-10.8z"/></svg>',
    rising: '<svg viewBox="0 0 24 24"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>'
  };
  const NOTE = '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';
  const QUOTES = ['ok this review is so real', 'wait i need to listen to this again', 'hot take but i agree', 'the way you put that 😭', 'this is going straight on my list', 'you said it better than i could'];
  function acts() {
    // your reviewed albums (newest first); none yet → a few off the shelf so the panel isn't empty in the demo
    let mine = SD.allMarks().filter(m => m.rating || m.text).sort((x, y) => y.at - x.at).map(m => SD.album(m.key)).filter(Boolean);
    if (mine.length < 3) mine = mine.concat(SD.archive.slice().sort((x, y) => (y.reviewCount || 0) - (x.reviewCount || 0)).slice(0, 6));
    const us = friends().map(f => f.user), H = 36e5, now = Date.now(), out = [];
    if (mine[0]) out.push({ kind: 'viral', a: mine[0], at: now - 2 * H, stats: { likes: 1240, views: 18300, replies: 86, shares: 41 } });
    mine.slice(0, 7).forEach((a, i) => {
      const r = rng('act:' + a.key), hrs = [1, 5, 20, 30, 60, 100, 200, 300][i] || 400;
      const likers = us.slice().sort(() => r() - .5).slice(0, 1 + Math.floor(r() * 5));
      likers.forEach((u, j) => out.push({ kind: 'like', who: u, a, at: now - (hrs + j * 2) * H }));
      if (r() < 0.6) out.push({ kind: 'comment', who: us[Math.floor(r() * us.length)], a, at: now - (hrs + 1) * H, quote: QUOTES[Math.floor(r() * QUOTES.length)] });
    });
    if (mine[2]) out.push({ kind: 'rising', a: mine[2], at: now - 74 * H, stats: { likes: 212, views: 3400, replies: 14 } });
    us.slice(0, 3).forEach((u, i) => out.push({ kind: 'follow', who: u, at: now - [8, 50, 180][i] * H }));
    return out.sort((x, y) => y.at - x.at);
  }
  function batches() {
    const groups = new Map();
    acts().forEach(x => {
      const h = (Date.now() - x.at) / 36e5, bucket = h < 24 ? 0 : h < 168 ? 1 : 2;
      const solo = x.kind === 'viral' || x.kind === 'rising';
      const key = solo ? x.kind + x.a.key : bucket + '|' + x.kind + '|' + (x.a ? x.a.key : '');
      let g = groups.get(key);
      if (!g) groups.set(key, g = { bucket, kind: x.kind, a: x.a, at: x.at, list: [] });
      g.list.push(x);
    });
    return [...groups.values()];
  }
  const actUnseen = () => Math.max(0, batches().length - ST.actSeen);

  /* ── bits ── */
  const ago = at => { const m = Math.max(0, Math.round((Date.now() - at) / 60000));
    return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : m < 10080 ? Math.round(m / 1440) + 'd' : Math.round(m / 10080) + 'w'; };
  const num = n => n >= 10000 ? (n / 1000).toFixed(0) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n);
  const face = u => `<span class="dm-av" style="background-image:url('${esc(SD.face(u))}')"></span>`;
  const preview = m => !m ? '' : (m.me ? 'You: ' : '') + (m.album ? 'Sent ' + ((SD.album(m.album) || {}).album || 'an album') : m.text);
  const I = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>'
  };
  const people = () => {
    const fs = friends().map(f => f.user);
    return fs.concat(Object.keys(ST.threads).filter(u => fs.indexOf(u) < 0));
  };

  /* ── views ── */
  let root = null, CUR = '', Q = '';
  const B = u => `<b>${esc(u)}</b>`;
  function whoOf(g) {
    const us = [...new Set(g.list.map(x => x.who))];
    if (us.length === 1) return B(us[0]);
    if (us.length === 2) return B(us[0]) + ' and ' + B(us[1]);
    return `${B(us[0])}, ${B(us[1])} and ${us.length - 2} other${us.length === 3 ? '' : 's'}`;
  }
  function batchHtml(g, unread) {
    const A = g.a ? `<b>${esc(g.a.album)}</b>` : '';
    const reach = g.kind === 'viral' || g.kind === 'rising';
    const line = g.kind === 'viral' ? `Your review of ${A} is going viral` : g.kind === 'rising' ? `Your review of ${A} is picking up`
      : g.kind === 'follow' ? `${whoOf(g)} started following you` : g.kind === 'comment' ? `${whoOf(g)} replied to your review of ${A}` : `${whoOf(g)} liked your review of ${A}`;
    const us = [...new Set(g.list.map(x => x.who).filter(Boolean))];
    const lead = reach ? `<span class="ra-tile ra-tile--${g.kind}">${KIND_ICO[g.kind]}</span>`
      : `<span class="ra-faces${us.length > 1 ? ' is-two' : ''}">${us.slice(0, 2).map(face).join('')}<span class="ra-kind ra-kind--${g.kind}">${KIND_ICO[g.kind]}</span></span>`;
    const st = g.list[0].stats;
    const stats = reach && st ? `<span class="ra-stats">${[['likes', 'likes'], ['views', 'views'], ['replies', 'replies'], ['shares', 'shares']].filter(([k]) => st[k]).map(([k, w]) => `<span><b>${num(st[k])}</b>${w}</span>`).join('')}</span>` : '';
    const q = g.kind === 'comment' ? g.list.find(x => x.quote) : null;
    const one = g.kind === 'follow' && us.length === 1 ? us[0] : '';
    const fb = one && (ST.followBack || {})[one];
    return `<div class="ra-card${reach ? ' is-reach ra-card--' + g.kind : ''}${unread ? ' is-unread' : ''}">
      <div class="ra-main">${lead}<span class="ra-tx">${line} <i>${ago(g.at)}</i></span>
        ${g.a ? `<a class="ra-cov" href="${SD.albumHref(g.a)}" style="background-image:url('${esc(g.a.image)}')" aria-label="Open ${esc(g.a.album)}"></a>` : ''}
        ${one ? `<button type="button" class="ra-fb${fb ? ' on' : ''}" data-dm="followback" data-u="${esc(one)}">${fb ? 'Following' : 'Follow back'}</button>` : ''}</div>
      ${stats}${q ? `<span class="ra-quote">“${esc(q.quote)}”</span>` : ''}</div>`;
  }
  function paintInbox() {
    const bs = batches(), un = actUnseen();
    const line = bs.length ? batchHtml(bs[0]).replace(/[\s\S]*?<span class="ra-tx">([\s\S]*?) <i>[\s\S]*/, '$1').replace(/<[^>]+>/g, '') + ' · ' + ago(bs[0].at) : "You're all caught up";
    const q = Q.toLowerCase();
    const rows = people().map(u => ({ u, t: threadOf(u) })).filter(x => x.t.length && (!q || x.u.toLowerCase().indexOf(q) >= 0))
      .sort((a, b) => b.t[b.t.length - 1].at - a.t[a.t.length - 1].at);
    root.querySelector('.dm-inbox .dm-list').innerHTML = `
      ${q ? '' : `<button type="button" class="dm-row ra-row${un ? ' is-unread' : ''}" data-dm="activity"><span class="ra-ico">${NOTE}</span>
        <span class="dm-rowtx"><b>Recent activity</b><i>${esc(line)}</i></span>${un ? `<span class="ra-n">${un}</span>` : ''}</button>
      <div class="dm-lbl">Messages</div>`}
      ${rows.map(({ u, t }) => { const last = t[t.length - 1], n = unreadOf(u) > 0;
        return `<button type="button" class="dm-row${n ? ' is-unread' : ''}" data-dm="open" data-u="${esc(u)}">${face(u)}
          <span class="dm-rowtx"><b>${esc(u)}</b><i>${esc(preview(last))} · ${ago(last.at)}</i></span>${n ? '<span class="dm-dot"></span>' : ''}</button>`; }).join('')
        || '<div class="dm-empty">No one by that name.</div>'}`;
  }
  function msgHtml(m, i, t) {
    const side = m.me ? 'me' : 'them', next = t[i + 1], tail = !next || next.me !== m.me;
    if (m.album) {
      const a = SD.album(m.album); if (!a) return '';
      return `<div class="dm-msg ${side}${tail ? ' tail' : ''}"><a class="dm-card" href="${SD.albumHref(a)}"><img src="${esc(a.image)}" alt="">
        <span><b>${esc(a.album)}</b><i>${esc(a.artist)}${a.year ? ' · ' + a.year : ''}</i>${a.rating ? `<em>${SD.num(a.rating)}${SD.discs(a.rating)}</em>` : ''}</span></a></div>`;
    }
    return `<div class="dm-msg ${side}${tail ? ' tail' : ''}${m.fresh ? ' is-new' : ''}"><span class="dm-bub">${esc(m.text)}</span></div>`;
  }
  function paintThread(u, keep) {
    const v = root.querySelector('.dm-thread');
    const t = threadOf(u);
    const body = t.map((m, i) => msgHtml(m, i, t)).join('') + (v._typing === u ? '<div class="dm-msg them tail"><span class="dm-bub dm-typing"><i></i><i></i><i></i></span></div>' : '');
    if (keep && v.querySelector('.dm-msgs')) { v.querySelector('.dm-msgs').innerHTML = body; }
    else v.innerHTML = `
      <header class="dm-hd"><button type="button" class="dm-ic" data-dm="back" aria-label="Back">${I.back}</button>
        <span class="dm-who">${face(u)}<b>${esc(u)}</b></span><button type="button" class="dm-ic dlg-x" data-act="close" aria-label="Close">${ICO.x}</button></header>
      <div class="dm-msgs">${body}</div>
      <form class="dm-compose"><input type="text" placeholder="Message ${esc(u)}…" autocomplete="off" maxlength="1000"><button type="submit" aria-label="Send">${I.send}</button></form>`;
    t.forEach(m => { m.fresh = false; });
    const box = v.querySelector('.dm-msgs'); box.scrollTop = box.scrollHeight;
    ST.read[u] = t.length; save(); paintBadge();
  }
  function paintActivity() {
    const bs = batches(), LBL = ['Today', 'This week', 'Earlier'], seen = ST.actSeen;
    let out = '', last = -1;
    bs.forEach((g, i) => { if (g.bucket !== last) { out += `<div class="dm-lbl ra-when">${LBL[g.bucket]}</div>`; last = g.bucket; } out += batchHtml(g, i < bs.length - seen); });
    root.querySelector('.dm-activity').innerHTML = `
      <header class="dm-hd"><button type="button" class="dm-ic" data-dm="back" aria-label="Back">${I.back}</button><span class="dm-title">Recent activity</span>
        <button type="button" class="dm-ic dlg-x" data-act="close" aria-label="Close">${ICO.x}</button></header>
      <div class="ra-list">${out}</div>`;
    ST.actSeen = bs.length; save(); paintBadge();
  }
  function go(view) {
    CUR = view;
    root.querySelectorAll('.dm-view').forEach(s => s.classList.toggle('on', s.classList.contains('dm-' + view)));
  }
  function paintBadge() {
    const n = people().reduce((s, u) => s + (unreadOf(u) ? 1 : 0), 0) + (actUnseen() ? 1 : 0);
    const dot = document.getElementById('actDot'); if (dot) dot.hidden = !n;
  }

  SD.openDms = function () {
    Q = '';
    SD.openLayer(`<aside class="act dm" role="dialog" aria-label="Messages">
      <section class="dm-view dm-inbox on">
        <header class="dm-hd"><span class="dm-ic"></span><span class="dm-title">Messages</span>
          <button type="button" class="dm-ic" data-dm="new" aria-label="New message">${I.pen}</button>
          <button type="button" class="dm-ic dlg-x" data-act="close" aria-label="Close">${ICO.x}</button></header>
        <label class="dm-search">${I.search}<input type="search" placeholder="Search friends" autocomplete="off"></label>
        <div class="dm-list"></div>
      </section>
      <section class="dm-view dm-new">
        <header class="dm-hd"><button type="button" class="dm-ic" data-dm="back" aria-label="Back">${I.back}</button><span class="dm-title">New message</span>
          <button type="button" class="dm-ic dlg-x" data-act="close" aria-label="Close">${ICO.x}</button></header>
        <div class="dm-lbl">Friends</div>
        <div class="dm-list">${friends().map(f => `<button type="button" class="dm-row" data-dm="open" data-u="${esc(f.user)}">${face(f.user)}
          <span class="dm-rowtx"><b>${esc(f.user)}</b><i>${f.acts.length} review${f.acts.length === 1 ? '' : 's'}</i></span></button>`).join('')}</div>
      </section>
      <section class="dm-view dm-thread"></section>
      <section class="dm-view dm-activity"></section>
    </aside>`, 'layer--side');
    root = layer.querySelector('.dm');
    paintInbox();
    root.querySelector('.dm-search input').addEventListener('input', e => { Q = e.target.value.trim(); paintInbox(); });
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-dm]');
      if (!b) { if (e.target.closest('.dm a[href]')) SD.closeLayer(); return; }
      const k = b.dataset.dm;
      if (k === 'open') { root.querySelector('.dm-thread')._user = b.dataset.u; paintThread(b.dataset.u); go('thread'); setTimeout(() => { const i = root.querySelector('.dm-compose input'); if (i) i.focus(); }, 280); }
      else if (k === 'activity') { paintActivity(); go('activity'); }
      else if (k === 'new') go('new');
      else if (k === 'back') { paintInbox(); go('inbox'); }
      else if (k === 'followback') { ST.followBack = ST.followBack || {}; ST.followBack[b.dataset.u] = !ST.followBack[b.dataset.u]; save(); b.classList.toggle('on'); b.textContent = ST.followBack[b.dataset.u] ? 'Following' : 'Follow back'; }
    });
    root.addEventListener('submit', e => {
      e.preventDefault();
      const v = root.querySelector('.dm-thread'), u = v._user, inp = e.target.querySelector('input'), text = inp.value.trim();
      if (!u || !text) return;
      const t = threadOf(u);
      t.push({ me: true, at: Date.now(), text, fresh: true });
      inp.value = ''; save(); paintThread(u, true);
      if (!v['_answered' + u]) {   // they type, then answer once
        v['_answered' + u] = 1;
        setTimeout(() => { v._typing = u; if (CUR === 'thread' && v._user === u) paintThread(u, true); }, 900);
        setTimeout(() => {
          v._typing = '';
          t.push({ me: false, at: Date.now(), text: REPLIES[Math.floor(Math.random() * REPLIES.length)], fresh: true }); save();
          if (CUR === 'thread' && v._user === u && root.isConnected) paintThread(u, true); else paintBadge();
        }, 2600 + Math.random() * 1500);
      }
    });
    setTimeout(() => { const i = root.querySelector('.dm-search input'); if (i) i.focus({ preventScroll: true }); }, 60);
  };
  paintBadge();
})();
