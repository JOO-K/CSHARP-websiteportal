// A Gaussian splat in the scene, drawn by our own small renderer (no library): reads a SOG v3 bundle that has
// been unzipped into a folder (meta.json + lossless .webp data images, PlayCanvas's format), turns every
// Gaussian into a world-space centre + 3D covariance + colour, keeps those in three float textures, and draws
// one instanced quad per Gaussian, sorted far-to-near by a worker whenever the view changes.
// Format rules: https://developer.playcanvas.com/user-manual/gaussian-splatting/formats/sog/
const SH_C0 = 0.28209479177387814, TW = 1024;

// raw bytes of an image, exactly as stored (a 2D canvas would premultiply the alpha, which is data here)
function pixelReader() {
  const cv = new OffscreenCanvas(1, 1), gl = cv.getContext('webgl2'), fb = gl.createFramebuffer();
  return async url => {
    const bmp = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const out = new Uint8Array(bmp.width * bmp.height * 4); gl.readPixels(0, 0, bmp.width, bmp.height, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.deleteTexture(tex); bmp.close(); return out;
  };
}

const SORTER = `let pos, n; onmessage = e => {
  if (e.data.pos) { pos = e.data.pos; n = e.data.n; return; }   // the positions come once
  const v = e.data.v, d = new Float32Array(n); let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) { const z = pos[i * 3] * v[0] + pos[i * 3 + 1] * v[1] + pos[i * 3 + 2] * v[2]; d[i] = z; if (z < lo) lo = z; if (z > hi) hi = z; }
  const B = 65536, k = (B - 1) / Math.max(hi - lo, 1e-6), cnt = new Uint32Array(B + 1), key = new Uint16Array(n);
  for (let i = 0; i < n; i++) { const q = (d[i] - lo) * k | 0; key[i] = q; cnt[q + 1]++; }
  for (let i = 0; i < B; i++) cnt[i + 1] += cnt[i];
  const order = new Float32Array(n); for (let i = 0; i < n; i++) order[cnt[key[i]]++] = i;      // smallest view z (farthest) first
  postMessage({ order }, [order.buffer]);
};`;

// o: { THREE, dir, res (shared uniform), height (metres, feet to head), at [x, groundY, z], yaw, gain }
export async function load(o) {
  const T = o.THREE, meta = await (await fetch(o.dir + 'meta.json')).json(), N0 = meta.count, read = pixelReader();
  const step = 1 / Math.min(1, Math.max(0.1, o.keep || 1)), n = Math.floor(N0 / step), src = i => Math.min(N0 - 1, Math.floor(i * step)) * 4;   // keep < 1 = every few Gaussians only (weak machines)
  const [ml, mu, qt, sc, sh] = await Promise.all(['means_l', 'means_u', 'quats', 'scales', 'sh0'].map(f => read(o.dir + f + '.webp')));
  const H = Math.ceil(n / TW), A = new Float32Array(TW * H * 4), B = new Float32Array(TW * H * 4), C = new Float32Array(TW * H * 4), pos = new Float32Array(n * 3);
  const { mins, maxs } = meta.means, sCb = meta.scales.codebook, cCb = meta.sh0.codebook, un = (q, k) => { const v = mins[k] + (maxs[k] - mins[k]) * q / 65535; return Math.sign(v) * (Math.exp(Math.abs(v)) - 1); };
  // file frame -> our world: half a turn about Z (the format's rule for a Y-up world), then turn to face `yaw`
  const cy = Math.cos(o.yaw || 0), sy = Math.sin(o.yaw || 0), M = [-cy, 0, sy, 0, -1, 0, sy, 0, cy];   // rows of Ry * diag(-1,-1,1)
  const mul = (x, y, z) => [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z];
  // first pass: where the body is, so it can be scaled to a person's height and stood on the ground
  let ys = new Float32Array(n);
  for (let i = 0; i < n; i++) { const j = src(i), p = mul(un(mu[j] << 8 | ml[j], 0), un(mu[j + 1] << 8 | ml[j + 1], 1), un(mu[j + 2] << 8 | ml[j + 2], 2)); pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; ys[i] = p[1]; }
  ys.sort(); const y0 = ys[Math.floor(n * 0.002)], y1 = ys[Math.floor(n * 0.998)], S = (o.height || 1.78) / (y1 - y0); ys = null;
  let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += pos[i * 3]; cz += pos[i * 3 + 2]; } cx /= n; cz /= n;
  for (let i = 0; i < n; i++) {
    const j = src(i), k4 = i * 4, x = (pos[i * 3] - cx) * S + o.at[0], y = (pos[i * 3 + 1] - y0) * S + o.at[1], z = (pos[i * 3 + 2] - cz) * S + o.at[2];
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    // rotation: three bytes are an exponential map
    const px = (qt[j] - 128) / 127, py = (qt[j + 1] - 128) / 127, pz = (qt[j + 2] - 128) / 127, r = Math.hypot(px, py, pz), th = Math.PI / 2 * r, k = r > 1e-6 ? Math.sin(th) / r : 0;
    const w = Math.cos(th), qx = px * k, qy = py * k, qz = pz * k;
    const R = [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - w * qz), 2 * (qx * qz + w * qy), 2 * (qx * qy + w * qz), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - w * qx), 2 * (qx * qz - w * qy), 2 * (qy * qz + w * qx), 1 - 2 * (qx * qx + qy * qy)];
    // G = M * R * diag(scale); covariance = G * G^T (world units)
    const s0 = Math.exp(sCb[sc[j]]) * S, s1 = Math.exp(sCb[sc[j + 1]]) * S, s2 = Math.exp(sCb[sc[j + 2]]) * S, G = new Array(9);
    for (let a = 0; a < 3; a++) { const m0 = M[a * 3], m1 = M[a * 3 + 1], m2 = M[a * 3 + 2]; G[a * 3] = (m0 * R[0] + m1 * R[3] + m2 * R[6]) * s0; G[a * 3 + 1] = (m0 * R[1] + m1 * R[4] + m2 * R[7]) * s1; G[a * 3 + 2] = (m0 * R[2] + m1 * R[5] + m2 * R[8]) * s2; }
    const cov = (a, b) => G[a * 3] * G[b * 3] + G[a * 3 + 1] * G[b * 3 + 1] + G[a * 3 + 2] * G[b * 3 + 2];
    const cl = v => Math.min(255, Math.max(0, Math.round((0.5 + cCb[v] * SH_C0) * 255)));
    const grow = step > 1 ? Math.sqrt(step) : 1;                                // fewer Gaussians: each a little wider, so he stays solid
    A[k4] = x; A[k4 + 1] = y; A[k4 + 2] = z; A[k4 + 3] = cl(sh[j]) + cl(sh[j + 1]) * 256 + cl(sh[j + 2]) * 65536;
    B[k4] = cov(0, 0) * grow; B[k4 + 1] = cov(0, 1) * grow; B[k4 + 2] = cov(0, 2) * grow; B[k4 + 3] = Math.min(1, (sh[j + 3] / 204) ** 2);
    C[k4] = cov(1, 1) * grow; C[k4 + 1] = cov(1, 2) * grow; C[k4 + 2] = cov(2, 2) * grow;
  }
  const tex = d => { const t = new T.DataTexture(d, TW, H, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; };
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const order = new Float32Array(n); for (let i = 0; i < n; i++) order[i] = i;
  const idx = new T.InstancedBufferAttribute(order, 1); idx.setUsage(T.DynamicDrawUsage); geo.setAttribute('aIdx', idx); geo.instanceCount = n;
  const mat = new T.ShaderMaterial({
    uniforms: { tA: { value: tex(A) }, tB: { value: tex(B) }, tC: { value: tex(C) }, res: o.res, uGain: { value: o.gain || 1 }, uAA: { value: meta.model === 'antialiased' ? 1 : 0 } },
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `uniform sampler2D tA, tB, tC; uniform vec2 res; uniform float uAA; attribute float aIdx; varying vec4 vCol; varying vec2 vP;
      void main(){
        ivec2 uv = ivec2(int(mod(aIdx, ${TW}.)), int(floor(aIdx / ${TW}.))); vec4 a = texelFetch(tA, uv, 0), b = texelFetch(tB, uv, 0), c = texelFetch(tC, uv, 0);
        vec4 cam = viewMatrix * vec4(a.xyz, 1.), clip = projectionMatrix * cam;
        gl_Position = vec4(0., 0., 2., 1.);                                       // off screen unless it passes the tests below
        if (cam.z > -.12 || abs(clip.x) > clip.w * 1.25 || abs(clip.y) > clip.w * 1.25) return;
        mat3 V = mat3(b.x, b.y, b.z, b.y, c.x, c.y, b.z, c.y, c.z), W = mat3(viewMatrix);
        float fx = projectionMatrix[0][0] * res.x * .5, fy = projectionMatrix[1][1] * res.y * .5, iz = 1. / -cam.z;
        mat3 J = mat3(fx * iz, 0., 0., 0., fy * iz, 0., fx * cam.x * iz * iz, fy * cam.y * iz * iz, 0.), Mx = J * W, S = Mx * V * transpose(Mx);
        float d0 = S[0][0] * S[1][1] - S[0][1] * S[0][1], f = uAA > .5 ? .1 : .3, A_ = S[0][0] + f, D_ = S[1][1] + f, B_ = S[0][1], d1 = A_ * D_ - B_ * B_;
        float op = b.w * (uAA > .5 ? sqrt(max(d0 / d1, 0.)) : 1.); if (op < .004 || d1 <= 0.) return;
        float mid = .5 * (A_ + D_), rad = length(vec2(.5 * (A_ - D_), B_)), l1 = mid + rad, l2 = max(mid - rad, .05);
        vec2 ax = abs(B_) < 1e-9 ? vec2(1., 0.) : normalize(vec2(B_, l1 - A_));
        vec2 major = min(sqrt(l1), 512.) * ax, minor = min(sqrt(l2), 512.) * vec2(ax.y, -ax.x);
        vP = position.xy * 3.;                                                    // the quad reaches three standard deviations
        float pk = a.w; vec3 col = vec3(mod(pk, 256.), mod(floor(pk / 256.), 256.), floor(pk / 65536.)) / 255.;
        vCol = vec4(pow(col, vec3(2.2)), op);
        gl_Position = vec4(clip.xy / clip.w + (vP.x * major + vP.y * minor) * 2. / res, clip.z / clip.w, 1.);
      }`,
    fragmentShader: `uniform float uGain; varying vec4 vCol; varying vec2 vP;
      void main(){ float r2 = dot(vP, vP); if (r2 > 9.) discard; float al = vCol.a * exp(-.5 * r2); if (al < .004) discard; gl_FragColor = vec4(vCol.rgb * uGain * al, al); }`,
  });
  const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.position.set(o.at[0], o.at[1] + 0.9, o.at[2]); mesh.renderOrder = -2;
  const worker = new Worker(URL.createObjectURL(new Blob([SORTER], { type: 'text/javascript' })));
  let busy = false, last = [9, 9, 9]; const centre = new T.Vector3(o.at[0], o.at[1] + 0.9, o.at[2]), tmp = new T.Vector3();
  worker.postMessage({ pos, n });
  worker.onmessage = e => { idx.array.set(e.data.order); idx.needsUpdate = true; busy = false; };
  // call every frame: re-sorts (in the worker) when the direction you see him from has changed enough to matter
  function update(camera) {
    if (busy) return; const e = camera.matrixWorldInverse.elements, v = [e[2], e[6], e[10]];
    tmp.copy(centre).sub(camera.position); if (tmp.length() > 40) return;
    if (Math.abs(v[0] - last[0]) + Math.abs(v[1] - last[1]) + Math.abs(v[2] - last[2]) < 0.012) return;
    last = v; busy = true; worker.postMessage({ v });
  }
  return { mesh, update, count: n, height: (y1 - y0) * S };
}
