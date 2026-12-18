// The arcade machines' shared high-score tables. A score is a game id, a name of 1-6 letters A-Z and a whole
// number. They live in a Supabase table (see ../notes.sql, table slay_scores) so everyone sees the same board;
// until that table exists, or when offline, scores are kept on this device only and the board shows those.
const SB = { url: 'https://msxbtpnpioqtypkfyzhm.supabase.co', key: 'sb_publishable_jPR6r7DVZTNMv_KPesf8uw_urETvpwt', table: 'slay_scores' };
const KEY = 'sdweb:slayscores';
const local = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
const rest = (q, opt = {}) => fetch(`${SB.url}/rest/v1/${SB.table}${q}`, { ...opt, headers: { apikey: SB.key, Authorization: 'Bearer ' + SB.key, 'Content-Type': 'application/json', ...(opt.headers || {}) } });
// a name as an arcade machine takes it: capitals A-Z only, six at most
export const clean = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6);
const okRow = r => r && typeof r.name === 'string' && /^[A-Z]{1,6}$/.test(r.name) && Number.isFinite(r.score);
const merge = (a, b, n) => { const seen = new Set(), out = []; for (const r of [...a, ...b].sort((x, y) => y.score - x.score)) { const k = r.name + '|' + r.score; if (seen.has(k)) continue; seen.add(k); out.push({ name: r.name, score: r.score }); if (out.length >= n) break; } return out; };

// the best n scores for a game, highest first: [{ name, score }]. shared = whether they came from the common board
export async function top(game, n = 10) {
  const mine = (local()[game] || []).filter(okRow);
  try { const r = await rest(`?select=name,score&game=eq.${encodeURIComponent(game)}&order=score.desc&limit=${n}`); if (r.ok) { const rows = (await r.json()).filter(okRow); return { rows: merge(rows, mine, n), shared: true }; } } catch (e) {}
  return { rows: merge(mine, [], n), shared: false };
}
// record a score. Resolves to { rows, shared, rank } (rank = 1-based place of this score on the board, 0 if off it)
export async function submit(game, name, score, n = 10) {
  name = clean(name) || 'AAA'; score = Math.max(0, Math.min(2147483647, Math.round(+score || 0)));
  const all = local(); all[game] = merge([{ name, score }], (all[game] || []).filter(okRow), 50); try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {}
  try { await rest('', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ game, name, score }) }); } catch (e) {}
  const t = await top(game, n); return { ...t, rank: t.rows.findIndex(r => r.name === name && r.score === score) + 1 };
}
