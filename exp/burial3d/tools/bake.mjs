// The light baker: a path tracer over the patches in src/scene.js.   node tools/bake.mjs [samples per texel]
// Light = the fog outside (sampled through the window), up to 7 bounces. Nothing in the room is lit live.
// Writes baked/light.bin (half float RGBA irradiance) + baked/dir.bin (where it mostly comes from) + baked/manifest.json
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { buildScene, MATS, sky, ROOM, WIN_Z, FRAME, LEFT_X, SIDE, PROBES, inside, inside2, EYE, FLOOD, SLOTS, inFlood, inSlots, ATLAS_W } from '../src/scene.js';
const SPP = +(isMainThread ? process.argv[2] : workerData.spp) || 128, S = buildScene(), AH = S.atlasH, PI = Math.PI;
const jobs = []; S.patches.forEach((p, i) => { if (p.lw) for (let j = 0; j < p.lh; j++) jobs.push([i, j]); });
const [PX, PY, PZ] = PROBES.n, NP = PX * PY * PZ; for (let k = 0; k < NP; k += 20) jobs.push([-1, k]);      // light in the air, for the furniture

if (isMainThread) {
  const t0 = Date.now(), n = Math.max(1, Math.min(26, os.cpus().length - 4)), E = new Float32Array(ATLAS_W * AH * 4), Dr = new Float32Array(ATLAS_W * AH * 3), ctr = new Int32Array(new SharedArrayBuffer(4)), AIR = new Float32Array(NP * 12);
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => {
    const w = new Worker(url.fileURLToPath(import.meta.url), { workerData: { spp: SPP, seed: 77 + k * 7919, ctr } });
    w.on('message', m => { if (m.i < 0) { AIR.set(m.e, m.j * 12); return; } const p = S.patches[m.i]; for (let x = 0; x < p.lw; x++) { const o = (p.ly + m.j) * ATLAS_W + p.lx + x; for (let c = 0; c < 4; c++) E[o * 4 + c] = m.e[x * 4 + c]; for (let c = 0; c < 3; c++) Dr[o * 3 + c] = m.d[x * 3 + c]; } });
    w.on('error', no); w.on('exit', ok);
  })));
  // a small edge-safe blur inside each patch takes the last grain out, then the border texels are filled
  for (const p of S.patches) if (p.lw > 8 && p.lh > 8) for (const [B, C] of [[E, 4], [Dr, 3]]) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const src = B.slice();
    for (let y = 0; y < p.lh; y++) for (let x = 0; x < p.lw; x++) for (let c = 0; c < C; c++) {
      let s = 0, w = 0; for (let k = -2; k <= 2; k++) { const X = x + k * dx, Y = y + k * dy; if (X < 0 || Y < 0 || X >= p.lw || Y >= p.lh) continue; const g = [6, 4, 1][Math.abs(k)]; s += g * src[((p.ly + Y) * ATLAS_W + p.lx + X) * C + c]; w += g; }
      B[((p.ly + y) * ATLAS_W + p.lx + x) * C + c] = s / w;
    }
  }
  for (const p of S.patches) if (p.lw) for (const [B, C] of [[E, 4], [Dr, 3]]) for (let y = -2; y < p.lh + 2; y++) for (let x = -2; x < p.lw + 2; x++) {
    if (x >= 0 && y >= 0 && x < p.lw && y < p.lh) continue;
    const a = ((p.ly + y) * ATLAS_W + p.lx + x) * C, b = ((p.ly + Math.min(Math.max(y, 0), p.lh - 1)) * ATLAS_W + p.lx + Math.min(Math.max(x, 0), p.lw - 1)) * C; for (let c = 0; c < C; c++) B[a + c] = B[b + c];
  }
  const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
  const half = v => { f32[0] = v; const x = u32[0], e = ((x >> 23) & 255) - 112; if (e <= 0) return v > 0 ? Math.min(1023, Math.round(v * 16777216)) : 0; if (e > 30) return 0x7bff; return (e << 10) | ((x >> 13) & 1023); };
  const H = new Uint16Array(E.length); for (let i = 0; i < E.length; i++) H[i] = half(E[i]);
  const hs = v => v < 0 ? half(-v) | 0x8000 : half(v), A3 = new Uint16Array(NP * 12); for (let i = 0; i < NP; i++) for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) A3[(c * NP + i) * 4 + k] = hs(AIR[i * 12 + c * 4 + k]);      // one volume per colour: mean, then x y z slope
  const B8 = new Uint8Array(ATLAS_W * AH * 4); for (let i = 0; i < ATLAS_W * AH; i++) { const l = Math.hypot(Dr[i * 3], Dr[i * 3 + 1], Dr[i * 3 + 2]) || 1; for (let c = 0; c < 3; c++) B8[i * 4 + c] = Math.round((Dr[i * 3 + c] / l * 0.5 + 0.5) * 255); B8[i * 4 + 3] = 255; }
  const out = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '../baked');
  fs.writeFileSync(out + '/light.bin', Buffer.from(H.buffer)); fs.writeFileSync(out + '/dir.bin', B8); fs.writeFileSync(out + '/air.bin', Buffer.from(A3.buffer));
  fs.writeFileSync(out + '/manifest.json', JSON.stringify({ w: ATLAS_W, h: AH, spp: SPP, v: Date.now() }));
  console.log(`baked ${ATLAS_W}x${AH}, ${SPP} spp, ${n} threads, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
} else {
  // triangles + BVH
  const T = [], M = [];
  for (const p of S.patches) for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => p.f(a / p.nu, b / p.nv)), m = MATS[p.mat];
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) { T.push(q[a], q[b], q[c]); M.push(m.id); }
  }
  const NT = M.length, A = new Float64Array(NT * 9), G = new Float64Array(NT * 3), lo = new Float64Array(NT * 3), hi = new Float64Array(NT * 3), alb = [], emi = [];
  for (const m of Object.values(MATS)) { alb[m.id] = m.albedo; emi[m.id] = m.emissive; }
  for (let t = 0; t < NT; t++) {
    const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2];
    for (let k = 0; k < 3; k++) { A[t * 9 + k] = a[k]; A[t * 9 + 3 + k] = b[k] - a[k]; A[t * 9 + 6 + k] = c[k] - a[k]; lo[t * 3 + k] = Math.min(a[k], b[k], c[k]) - 1e-6; hi[t * 3 + k] = Math.max(a[k], b[k], c[k]) + 1e-6; G[t * 3 + k] = a[3 + k] + b[3 + k] + c[3 + k]; }
    const l = Math.hypot(G[t * 3], G[t * 3 + 1], G[t * 3 + 2]); for (let k = 0; k < 3; k++) G[t * 3 + k] /= l;
  }
  const nb = [], nl = [], nr = [], ord = [];
  (function build(ids) {
    const me = nl.length, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; nl.push(0); nr.push(0); nb.push(b);
    for (const i of ids) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], lo[i * 3 + k]); b[3 + k] = Math.max(b[3 + k], hi[i * 3 + k]); }
    if (ids.length <= 4) { nl[me] = -(ord.length + 1); nr[me] = ids.length; ord.push(...ids); return me; }
    const e = [0, 1, 2].map(k => b[3 + k] - b[k]), ax = e.indexOf(Math.max(...e)); ids.sort((p, q) => lo[p * 3 + ax] + hi[p * 3 + ax] - lo[q * 3 + ax] - hi[q * 3 + ax]);
    const m = ids.length >> 1; nl[me] = build(ids.slice(0, m)); nr[me] = build(ids.slice(m)); return me;
  })(Array.from({ length: NT }, (_, i) => i));
  const NB = Float64Array.from(nb.flat()), NL = Int32Array.from(nl), NR = Int32Array.from(nr), OR = Int32Array.from(ord), st = new Int32Array(128);
  let hT = 0, hI = -1;
  function hit(ox, oy, oz, dx, dy, dz, max, any) {
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let sp = 0; st[sp++] = 0; hT = max; hI = -1;
    while (sp) {
      const n = st[--sp], k = n * 6; let a = (NB[k] - ox) * ix, b = (NB[k + 3] - ox) * ix, t0 = Math.min(a, b), t1 = Math.max(a, b);
      a = (NB[k + 1] - oy) * iy; b = (NB[k + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      a = (NB[k + 2] - oz) * iz; b = (NB[k + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      if (t1 < Math.max(t0, 0) || t0 > hT) continue;
      if (NL[n] >= 0) { st[sp++] = NL[n]; st[sp++] = NR[n]; continue; }
      for (let q = -NL[n] - 1, e = q + NR[n]; q < e; q++) {
        const t = OR[q], o = t * 9, e1x = A[o + 3], e1y = A[o + 4], e1z = A[o + 5], e2x = A[o + 6], e2y = A[o + 7], e2z = A[o + 8];
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-14) continue;
        const inv = 1 / det, tx = ox - A[o], ty = oy - A[o + 1], tz = oz - A[o + 2], u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
        const d = (e2x * qx + e2y * qy + e2z * qz) * inv; if (d > 1e-4 && d < hT) { hT = d; hI = t; if (any) return true; }
      }
    }
    return hI >= 0;
  }
  let seed = workerData.seed >>> 0; const R = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
  const L = [0, 0, 0], K = [0, 0, 0], dir = [0, 0, 0]; let X, Y, Z, nx, ny, nz;
  const WA = ROOM.w * ROOM.h;
  // light arriving straight from the window at X,Y,Z; a (r1, r2) pair picks the window point
  let direct = function (r1, r2, tr, tg, tb, first) {
    if (!first) for (const [B, lit] of [[FLOOD, inFlood], [SLOTS, inSlots]]) {   // the beams' BOUNCES only: the viewer draws where they land itself, sharp
      const c = -(B.d[0] * nx + B.d[1] * ny + B.d[2] * nz); if (c > 0 && lit(X, Y, Z) && !hit(X, Y, Z, -B.d[0], -B.d[1], -B.d[2], B === FLOOD ? 30 : (ROOM.h - Y) / -B.d[1] - 0.02, true)) { const k = c / EYE * (B.leaf || 1); put(B.c[0] * k * tr, B.c[1] * k * tg, B.c[2] * k * tb, 0, 0, 0, false); }
    }
    let wx = (r1 - 0.5) * ROOM.w - X, wy = r2 * ROOM.h - Y, wz = WIN_Z + 0.01 - Z;
    if (inside(wx + X, wy + Y, FRAME)) {
      const d2 = wx * wx + wy * wy + wz * wz, d = Math.sqrt(d2); wx /= d; wy /= d; wz /= d; const c = wx * nx + wy * ny + wz * nz;
      if (c > 0 && wz < 0 && !hit(X, Y, Z, wx, wy, wz, d - 0.012, true)) { sky(wx, wy, wz, K); const k = Math.min(c * -wz * WA / d2, 6); put(K[0] * k * tr, K[1] * k * tg, K[2] * k * tb, wx, wy, wz, first); }
    }
  }
  // ... and from the side window
  const direct2 = direct; direct = function (r1, r2, tr, tg, tb, first) {
    direct2(r1, r2, tr, tg, tb, first);
    let wx = LEFT_X + 0.01 - X, wy = r2 * ROOM.h - Y, wz = WIN_Z + r1 * SIDE - Z; if (!inside2(wz + Z, wy + Y, 0.05)) return;
    const d2 = wx * wx + wy * wy + wz * wz, d = Math.sqrt(d2); wx /= d; wy /= d; wz /= d; const c = wx * nx + wy * ny + wz * nz;
    if (c > 0 && wx < 0 && !hit(X, Y, Z, wx, wy, wz, d - 0.012, true)) { sky(wx, wy, wz, K); const k = Math.min(c * -wx * SIDE * ROOM.h / d2, 6); put(K[0] * k * tr, K[1] * k * tg, K[2] * k * tb, wx, wy, wz, first); }
  };
  let fx = 0, fy = 0, fz = 0;
  function put(r, g, b, wx, wy, wz, first) { L[0] += r; L[1] += g; L[2] += b; const l = r * 0.3 + g * 0.6 + b * 0.1; if (first) { dir[0] += wx * l; dir[1] += wy * l; dir[2] += wz * l; } else { dir[0] += fx * l; dir[1] += fy * l; dir[2] += fz * l; } }
  for (;;) {
    const j0 = Atomics.add(workerData.ctr, 0, 1); if (j0 >= jobs.length) break;
    if (jobs[j0][0] < 0) {                                                  // probes: average light and which way it leans, in every direction
      const k0 = jobs[j0][1], n = Math.min(20, NP - k0), o = new Float32Array(n * 12), N = SPP * 8;
      for (let q = 0; q < n; q++) { const k = k0 + q, at = [k % PX, (k / PX | 0) % PY, k / (PX * PY) | 0].map((v, a) => PROBES.lo[a] + (PROBES.hi[a] - PROBES.lo[a]) * v / (PROBES.n[a] - 1));
        for (let s = 0; s < N; s++) { const cy = 1 - 2 * (s + R()) / N, a = 2 * PI * R(), sr = Math.sqrt(1 - cy * cy); let wx = sr * Math.cos(a), wy = cy, wz = sr * Math.sin(a); const D0 = [wx, wy, wz]; let tr = 1, tg = 1, tb = 1; X = at[0]; Y = at[1]; Z = at[2]; L[0] = L[1] = L[2] = 0;
          for (let b = 0; b < 6; b++) { if (!hit(X, Y, Z, wx, wy, wz, 1e9, false)) { if (b === 0) { sky(wx, wy, wz, K); L[0] += K[0]; L[1] += K[1]; L[2] += K[2]; } break; } const m = M[hI], gx = G[hI * 3], gy = G[hI * 3 + 1], gz = G[hI * 3 + 2]; if (gx * wx + gy * wy + gz * wz > 0) break;
            X += wx * hT + gx * 0.004; Y += wy * hT + gy * 0.004; Z += wz * hT + gz * 0.004; nx = gx; ny = gy; nz = gz; tr *= alb[m][0]; tg *= alb[m][1]; tb *= alb[m][2]; direct(R(), R(), tr / PI, tg / PI, tb / PI, false);
            const l = Math.hypot(...[wx, wy, wz] = [R() - R() + R() - R(), R() - R() + R() - R(), R() - R() + R() - R()]) || 1; wx = wx / l + gx; wy = wy / l + gy; wz = wz / l + gz; const l2 = Math.hypot(wx, wy, wz) || 1; wx /= l2; wy /= l2; wz /= l2; }
          for (let c = 0; c < 3; c++) { const v = Math.min(L[c], 2) / N; o[q * 12 + c * 4] += v; for (let a = 0; a < 3; a++) o[q * 12 + c * 4 + 1 + a] += v * D0[a]; } } }
      parentPort.postMessage({ i: -1, j: k0, e: o }); continue;
    }
    const [pi, j] = jobs[j0], p = S.patches[pi], e = new Float32Array(p.lw * 4), dd = new Float32Array(p.lw * 3), g = Math.ceil(Math.sqrt(SPP)), N = g * g;
    for (let x = 0; x < p.lw; x++) {
      L[0] = L[1] = L[2] = dir[0] = dir[1] = dir[2] = 0;
      const q = p.f(x / (p.lw - 1), j / (p.lh - 1));
      for (let s = 0; s < N; s++) {
        nx = q[3]; ny = q[4]; nz = q[5]; X = q[0] + nx * 0.004; Y = q[1] + ny * 0.004; Z = q[2] + nz * 0.004;
        direct(((s % g) + R()) / g, ((s / g | 0) + R()) / g, 1, 1, 1, true);
        let tr = PI, tg = PI, tb = PI;                                    // cosine sampling: irradiance = pi * mean radiance
        for (let b = 0; b < 7; b++) {
          const u = R(), a = 2 * PI * R(), sr = Math.sqrt(u), up = Math.abs(ny) < 0.9, ax = up ? 0 : 1, ay = up ? 1 : 0;
          let t1x = ay * nz, t1y = -ax * nz, t1z = ax * ny - ay * nx; const l = 1 / Math.hypot(t1x, t1y, t1z); t1x *= l; t1y *= l; t1z *= l;
          const t2x = ny * t1z - nz * t1y, t2y = nz * t1x - nx * t1z, t2z = nx * t1y - ny * t1x, c1 = sr * Math.cos(a), c2 = sr * Math.sin(a), c3 = Math.sqrt(1 - u);
          const wx = t1x * c1 + t2x * c2 + nx * c3, wy = t1y * c1 + t2y * c2 + ny * c3, wz = t1z * c1 + t2z * c2 + nz * c3;
          if (!hit(X, Y, Z, wx, wy, wz, 1e9, false)) break;                 // out of the window: counted by direct()
          const m = M[hI]; if (emi[m]) break;
          if (b === 0) { fx = wx; fy = wy; fz = wz; }
          let gx = G[hI * 3], gy = G[hI * 3 + 1], gz = G[hI * 3 + 2]; if (gx * wx + gy * wy + gz * wz > 0) break;
          X += wx * hT + gx * 0.004; Y += wy * hT + gy * 0.004; Z += wz * hT + gz * 0.004; nx = gx; ny = gy; nz = gz;
          const al = alb[m]; tr *= al[0]; tg *= al[1]; tb *= al[2];
          if (b > 1) { const q2 = Math.min(0.95, Math.max(tr, tg, tb)); if (R() > q2) break; tr /= q2; tg /= q2; tb /= q2; }
          direct(R(), R(), tr / PI, tg / PI, tb / PI, false);
        }
      }
      for (let c = 0; c < 3; c++) { e[x * 4 + c] = L[c] / N; dd[x * 3 + c] = dir[c]; } e[x * 4 + 3] = 1;
    }
    parentPort.postMessage({ i: pi, j, e, d: dd });
  }
}
