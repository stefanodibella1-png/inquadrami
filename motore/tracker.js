// Riconoscimento e inseguimento di un'immagine piana. Nessuna libreria. Gira in un worker.
function makeTracker(ref, RW, RH, mask, CU = 0) { // CU: larghezza etichetta / raggio della bottiglia, 0 = piana
  // ---------- utilità ----------
  const rnd = (() => { let s = 12345; return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); })();
  function blur(src, w, h) {
    const t = new Uint8Array(w * h), o = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) { const r = y * w; t[r] = src[r]; t[r + w - 1] = src[r + w - 1]; for (let x = 1; x < w - 1; x++) t[r + x] = (src[r + x - 1] + 2 * src[r + x] + src[r + x + 1] + 2) >> 2; }
    o.set(t); for (let y = 1; y < h - 1; y++) { const r = y * w; for (let x = 0; x < w; x++) o[r + x] = (t[r + x - w] + 2 * t[r + x] + t[r + x + w] + 2) >> 2; }
    return o;
  }
  function resize(src, w, h, W, H) {
    const o = new Uint8Array(W * H), kx = w / W, ky = h / H, n = Math.max(1, Math.round(kx));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const X = Math.min(w - 1.001, Math.max(0, (x + (i + .5) / n) * kx - .5)), Y = Math.min(h - 1.001, Math.max(0, (y + (j + .5) / n) * ky - .5)), a = X | 0, b = Y | 0, u = X - a, v = Y - b, p = b * w + a;
        s += (src[p] * (1 - u) + src[p + 1] * u) * (1 - v) + (src[p + w] * (1 - u) + src[p + w + 1] * u) * v;
      } o[y * W + x] = s / (n * n) + .5;
    } return o;
  }
  const half = (s, w, h) => { const W = w >> 1, H = h >> 1, o = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = 2 * y * w + 2 * x; o[y * W + x] = (s[p] + s[p + 1] + s[p + w] + s[p + w + 1] + 2) >> 2; } return { d: o, w: W, h: H }; };
  // ---------- angoli FAST-9 ----------
  const CX = [0, 1, 2, 3, 3, 3, 2, 1, 0, -1, -2, -3, -3, -3, -2, -1], CY = [-3, -3, -2, -1, 0, 1, 2, 3, 3, 3, 2, 1, 0, -1, -2, -3];
  function corners(im, w, h, th, cell, per, m) {
    const off = CX.map((x, i) => CY[i] * w + x), gw = Math.ceil(w / cell), gh = Math.ceil(h / cell), g = Array.from({ length: gw * gh }, () => []);
    for (let y = m; y < h - m; y++) for (let x = m; x < w - m; x++) {
      const p = y * w + x, c = im[p], hi = c + th, lo = c - th;
      const a = im[p + off[0]], b = im[p + off[8]]; if (!(a > hi || a < lo || b > hi || b < lo)) continue;
      const d = im[p + off[4]], e = im[p + off[12]]; if (!(d > hi || d < lo || e > hi || e < lo)) continue;
      let bi = 0, di = 0, ok = false;
      for (let i = 0; i < 25 && !ok; i++) { const v = im[p + off[i & 15]]; if (v > hi) { bi++; di = 0; } else if (v < lo) { di++; bi = 0; } else bi = di = 0; if (bi > 8 || di > 8) ok = true; }
      if (!ok) continue;
      let s = 0; for (let i = 0; i < 16; i++) { const v = Math.abs(im[p + off[i]] - c) - th; if (v > 0) s += v; }
      const q = g[((y / cell) | 0) * gw + ((x / cell) | 0)];
      let near = -1; for (let i = 0; i < q.length; i++) if (Math.abs(q[i][0] - x) < 4 && Math.abs(q[i][1] - y) < 4) { near = i; break; }
      if (near >= 0) { if (q[near][2] < s) q[near] = [x, y, s]; } else q.push([x, y, s]);
    }
    const out = []; for (const q of g) { q.sort((a, b) => b[2] - a[2]); for (let i = 0; i < Math.min(per, q.length); i++) out.push(q[i]); }
    return out;
  }
  // ---------- descrittore binario orientato (256 bit) ----------
  const NR = 32, PAT = []; { const G = () => { let r; do r = (rnd() + rnd() + rnd() + rnd() - 2) * 10; while (Math.abs(r) > 12); return r; }; for (let i = 0; i < 256; i++) PAT.push([G(), G(), G(), G()]); }
  const ROT = Array.from({ length: NR }, (_, k) => { const a = k / NR * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), o = new Int8Array(1024); PAT.forEach(([x, y, X, Y], i) => { const q = (x, y) => [Math.round(x * c - y * s), Math.round(x * s + y * c)], A = q(x, y), B = q(X, Y); o.set([A[0], A[1], B[0], B[1]].map((v) => Math.max(-15, Math.min(15, v))), i * 4); }); return o; });
  const DISC = []; for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) if (x * x + y * y <= 105) DISC.push([x, y]);
  function describe(im, w, pts) {
    const D = new Int32Array(pts.length * 8), offs = ROT.map((o) => { const r = new Int32Array(512); for (let i = 0; i < 512; i++) r[i] = o[i * 2 + 1] * w + o[i * 2]; return r; });
    pts.forEach(([x, y], n) => {
      const p = y * w + x; let mx = 0, my = 0; for (const [a, b] of DISC) { const v = im[p + b * w + a]; mx += a * v; my += b * v; }
      const k = Math.round(((Math.atan2(my, mx) / (2 * Math.PI) + 1) % 1) * NR) % NR, o = offs[k];
      for (let i = 0; i < 8; i++) { let v = 0; for (let j = 0; j < 32; j++) { const q = (i * 32 + j) * 2; v |= (im[p + o[q]] < im[p + o[q + 1]] ? 1 : 0) << j; } D[n * 8 + i] = v; }
    }); return D;
  }
  const pop = (v) => { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
  // ---------- omografia: minimi quadrati pesati ----------
  function solveH(P, W) { // P: [x,y,u,v]; x,y in unità del disegno
    const n = P.length; if (n < 4) return null;
    let mu = 0, mv = 0; for (const p of P) { mu += p[2]; mv += p[3]; } mu /= n; mv /= n; let sc = 0; for (const p of P) sc += Math.abs(p[2] - mu) + Math.abs(p[3] - mv); sc = sc / (2 * n) || 1;
    const A = new Float64Array(72);
    const add = (r, b, w) => { for (let i = 0; i < 8; i++) { if (!r[i]) continue; const k = w * r[i]; for (let j = i; j < 8; j++) A[i * 9 + j] += k * r[j]; A[i * 9 + 8] += k * b; } };
    for (let i = 0; i < n; i++) { const [X, Y, U, V] = P[i], x = X - .5, y = Y - .7, u = (U - mu) / sc, v = (V - mv) / sc, w = W ? W[i] : 1; if (!w) continue; add([x, y, 1, 0, 0, 0, -u * x, -u * y], u, w); add([0, 0, 0, x, y, 1, -v * x, -v * y], v, w); }
    for (let i = 0; i < 8; i++) for (let j = 0; j < i; j++) A[i * 9 + j] = A[j * 9 + i];
    for (let c = 0; c < 8; c++) { let b = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r * 9 + c]) > Math.abs(A[b * 9 + c])) b = r; if (Math.abs(A[b * 9 + c]) < 1e-10) return null; if (b !== c) for (let j = 0; j < 9; j++) { const t = A[c * 9 + j]; A[c * 9 + j] = A[b * 9 + j]; A[b * 9 + j] = t; } for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r * 9 + c] / A[c * 9 + c]; if (f) for (let j = c; j < 9; j++) A[r * 9 + j] -= f * A[c * 9 + j]; } }
    const h = Array.from({ length: 8 }, (_, i) => A[i * 9 + 8] / A[i * 9 + i]); h.push(1);
    const g = []; for (let j = 0; j < 3; j++) { g[j] = sc * h[j] + mu * h[6 + j]; g[3 + j] = sc * h[3 + j] + mv * h[6 + j]; g[6 + j] = h[6 + j]; }
    for (let i = 0; i < 3; i++) g[i * 3 + 2] -= .5 * g[i * 3] + .7 * g[i * 3 + 1];
    const z = g[8]; return Math.abs(z) < 1e-9 ? null : g.map((v) => v / z);
  }
  const map = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w, w]; };
  // etichetta su cilindro: x è la distanza lungo la carta; la posa H resta quella del piano che tocca la bottiglia al centro
  const curvo = (x, y) => { const a = (x - .5) * CU; return [.5 + Math.sin(a) / CU, y, (Math.cos(a) - 1) / CU]; }, terza = (H, w, h) => { const f = .77 * Math.max(w, h), c = (i) => [(H[i] - w / 2 * H[6 + i]) / f, (H[3 + i] - h / 2 * H[6 + i]) / f, H[6 + i]], A = c(0), B = c(1), n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], m = Math.hypot(...n), l = -Math.sqrt(Math.hypot(...A) * Math.hypot(...B)) / m, [X, Y, Z] = n.map((v) => v * l); return [f * X + w / 2 * Z, f * Y + h / 2 * Z, Z]; };
  let FW = 640, FH = 640; const mapC = (H, x, y) => { if (!CU) return map(H, x, y); const t = H.t ||= terza(H, FW, FH), [X, Y, Z] = curvo(x, y), w = H[6] * X + H[7] * Y + H[8] + Z * t[2]; return [(H[0] * X + H[1] * Y + H[2] + Z * t[0]) / w, (H[3] * X + H[4] * Y + H[5] + Z * t[1]) / w, w]; };
  const spiana = (P, H) => { if (!CU) return P; return P.map((p) => { const [X, Y] = curvo(p[0], p[1]), a = mapC(H, p[0], p[1]), b = map(H, X, Y); return [X, Y, p[2] - a[0] + b[0], p[3] - a[1] + b[1]]; }); };
  const AR = RH / RW, CORN = [[0, 0], [1, 0], [1, AR], [0, AR]];
  function sane(H, w, h) {
    const c = CORN.map(([x, y]) => map(H, x, y)); if (c.some((p) => !(p[2] > .05))) return false;
    let area = 0; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], d = c[(i + 2) % 4]; area += a[0] * b[1] - b[0] * a[1]; if ((b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]) <= 0) return false; }
    // un rettangolo rigido visto da una fotocamera: lati ortogonali e nelle giuste proporzioni
    const f = .77 * Math.max(w, h), col = (i) => [(H[i] - w / 2 * H[6 + i]) / f, (H[3 + i] - h / 2 * H[6 + i]) / f, H[6 + i]], A = col(0), B = col(1), na = Math.hypot(...A), nb = Math.hypot(...B);
    if (Math.abs(Math.log(na / nb)) > .2 || Math.abs(A[0] * B[0] + A[1] * B[1] + A[2] * B[2]) > .2 * na * nb) return false;
    const l = (i, j) => Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1]), q = (a, b) => Math.max(a, b) / Math.min(a, b);
    return area / 2 > w * h * .015 && q(l(0, 1), l(2, 3)) < 2.2 && q(l(1, 2), l(3, 0)) < 2.2 && q(l(0, 1) * AR, l(1, 2)) < 2.6;
  }
  // ---------- preparazione del disegno ----------
  const free = (x, y) => (!CU || Math.abs((x - .5) * CU) < 1.05) && (!mask || !(x > mask[0] && x < mask[2] && y > mask[1] && y < mask[3]));
  const LV = [], pos = [], des = [];
  for (let s = 1; RW * s > 90; s /= 1.26) {
    const w = Math.round(RW * s), h = Math.round(RH * s), d = blur(s === 1 ? ref : resize(ref, RW, RH, w, h), w, h); LV.push({ d, w, h });
    let c = corners(d, w, h, 14, 18, 3, 17).filter((p) => free(p[0] / w, p[1] / w)); c.sort((a, b) => b[2] - a[2]); c = c.slice(0, 340);
    const D = describe(d, w, c); c.forEach((p) => pos.push((p[0] + .5) / w, (p[1] + .5) / w)); des.push(...D);
  }
  const RP = Float32Array.from(pos), RD = Int32Array.from(des), RN = RP.length / 2;
  const TP = corners(LV[0].d, LV[0].w, LV[0].h, 16, Math.round(RW / 11), 1, 10).map((p) => [(p[0] + .5) / RW, (p[1] + .5) / RW]).filter((p) => free(p[0], p[1]));
  // ---------- ricerca nell'immagine intera ----------
  function detect(im, w, h) {
    const b = blur(im, w, h); let c = corners(b, w, h, 14, 22, 5, 17); if (c.length < 140) c = corners(b, w, h, 7, 22, 5, 17);
    if (c.length > 700) { c.sort((x, y) => y[2] - x[2]); c.length = 700; }
    const D = describe(b, w, c), M = [];
    for (let i = 0; i < c.length; i++) {
      const o = i * 8, a0 = D[o], a1 = D[o + 1], a2 = D[o + 2], a3 = D[o + 3], a4 = D[o + 4], a5 = D[o + 5], a6 = D[o + 6], a7 = D[o + 7]; let b1 = 257, b2 = 257, k = -1;
      for (let j = 0, q = 0; j < RN; j++, q += 8) {
        let d = pop(a0 ^ RD[q]) + pop(a1 ^ RD[q + 1]); if (d > 40) continue; d += pop(a2 ^ RD[q + 2]) + pop(a3 ^ RD[q + 3]); if (d >= b2) continue; d += pop(a4 ^ RD[q + 4]) + pop(a5 ^ RD[q + 5]) + pop(a6 ^ RD[q + 6]) + pop(a7 ^ RD[q + 7]);
        if (d < b1) { if (k < 0 || Math.abs(RP[2 * k] - RP[2 * j]) + Math.abs(RP[2 * k + 1] - RP[2 * j + 1]) > .04) b2 = b1; b1 = d; k = j; }
        else if (d < b2 && Math.abs(RP[2 * k] - RP[2 * j]) + Math.abs(RP[2 * k + 1] - RP[2 * j + 1]) > .04) b2 = d;
      }
      if (k >= 0 && b1 < 72 && b1 < .86 * b2) M.push([RP[2 * k], RP[2 * k + 1], c[i][0] + .5, c[i][1] + .5, b1]);
    }
    if (M.length < 10) return null; M.sort((x, y) => x[4] - y[4]); if (M.length > 260) M.length = 260;
    const M0 = CU ? M.map((m) => { const c = curvo(m[0], m[1]); return [c[0], c[1], m[2], m[3], m[4]]; }) : M, soglia = CU ? 70 : 20;
    let best = null, bn = 0; const top = Math.min(M.length, 110);
    for (let it = 0; it < 500; it++) {
      const lim = Math.min(top, 14 + (it >> 1)), s = []; let g = 0; while (s.length < 4 && g++ < 30) { const m = M0[(rnd() * lim) | 0]; if (s.every((q) => Math.hypot(q[0] - m[0], q[1] - m[1]) > (CU ? .07 : .12) && Math.hypot(q[2] - m[2], q[3] - m[3]) > 8)) s.push(m); }
      if (s.length < 4) continue; const H = solveH(s); if (!H || !sane(H, w, h)) continue;
      let n = 0; for (const m of M0) { const p = map(H, m[0], m[1]), dx = p[0] - m[2], dy = p[1] - m[3]; if (dx * dx + dy * dy < soglia) n++; }
      if (n > bn) { bn = n; best = H; if (n > 45 && n > M.length * .6) break; }
    }
    if (bn < 9) return null;
    for (let k = 0; k < (CU ? 8 : 3); k++) { const I = M.filter((m) => { const p = mapC(best, m[0], m[1]); return Math.hypot(p[0] - m[2], p[1] - m[3]) < (CU ? 12 - k : 5); }), H = solveH(spiana(I, best)); if (!H || !sane(H, w, h)) break; best = H; }
    return best;
  }
  // ---------- inseguimento: confronto di tasselli ----------
  const T = new Float32Array(169);
  function step(im, w, h, H, s, R, r, count, minC, TP_ = TP) { // s: scala fotogramma (1 o .5)
    const out = [], cs = [], N = (2 * r + 1) ** 2, st = Math.max(1, Math.floor(TP_.length / count));
    for (let n = 0; n < TP_.length; n += st) {
      const [x, y] = TP_[n], p = mapC(H, x, y), e = .01, px = mapC(H, x + e, y), py = mapC(H, x, y + e), a = (px[0] - p[0]) / e * s, b = (py[0] - p[0]) / e * s, c = (px[1] - p[1]) / e * s, d = (py[1] - p[1]) / e * s, det = a * d - b * c; if (!(det > 1)) continue;
      const cx = p[0] * s - .5, cy = p[1] * s - .5, ix = Math.round(cx), iy = Math.round(cy), m = R + r + 1; if (ix < m || iy < m || ix >= w - m || iy >= h - m) continue;
      let li = 0, sz = Math.sqrt(det); while (li < LV.length - 1 && LV[li + 1].w > sz * .95) li++; const L = LV[li], q = L.w;
      let sum = 0, sq = 0, i = 0, ok = true;
      for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const X = (x + (d * u - b * v) / det) * q - .5, Y = (y + (a * v - c * u) / det) * q - .5; if (X < 0 || Y < 0 || X >= L.w - 1 || Y >= L.h - 1) { ok = false; T[i++] = 0; continue; } const A = X | 0, B = Y | 0, f = X - A, g = Y - B, o = B * L.w + A, z = (L.d[o] * (1 - f) + L.d[o + 1] * f) * (1 - g) + (L.d[o + L.w] * (1 - f) + L.d[o + L.w + 1] * f) * g; T[i++] = z; sum += z; sq += z * z; }
      if (!ok) continue; const vt = sq - sum * sum / N; if (vt < N * 60) continue; const mt = sum / N;
      let bs = -1, bx = 0, by = 0; const S = 2 * R + 1, sc = new Float32Array(S * S);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        let s1 = 0, s2 = 0, c1 = 0, k = 0; for (let v = -r; v <= r; v++) { let o = (iy + dy + v) * w + ix + dx - r; for (let u = -r; u <= r; u++) { const z = im[o++]; s1 += z; s2 += z * z; c1 += z * T[k++]; } }
        const vi = s2 - s1 * s1 / N, z = vi < N * 12 ? -1 : (c1 - s1 * mt) / Math.sqrt(vi * vt); sc[(dy + R) * S + dx + R] = z; if (z > bs) { bs = z; bx = dx; by = dy; }
      }
      if (bs < minC) continue; let fx = 0, fy = 0; const o = (by + R) * S + bx + R;
      if (Math.abs(bx) < R && Math.abs(by) < R) { const l = sc[o - 1], g = sc[o + 1], u = sc[o - S], v = sc[o + S]; fx = (l - g) / (2 * (l - 2 * bs + g) || 1); fy = (u - v) / (2 * (u - 2 * bs + v) || 1); fx = Math.max(-.5, Math.min(.5, fx)); fy = Math.max(-.5, Math.min(.5, fy)); }
      out.push([x, y, (ix + bx + fx + .5) / s, (iy + by + fy + .5) / s]); cs.push(bs);
    }
    return { P: out, C: cs, tried: Math.ceil(TP_.length / st) };
  }
  function robust(P, C, H0, t) {
    let H = H0; // prima: traslazione mediana, poi pesi robusti
    const med = (a) => a.sort((x, y) => x - y)[a.length >> 1], D = P.map((p) => { const q = mapC(H, p[0], p[1]); return [p[2] - q[0], p[3] - q[1]]; }), mx = med(D.map((d) => d[0])), my = med(D.map((d) => d[1]));
    let W = D.map((d, i) => Math.hypot(d[0] - mx, d[1] - my) < 3 * t ? C[i] : 0), n = 0;
    for (let k = 0; k < 5; k++) { const G = solveH(spiana(P, H), W); if (!G) return null; H = G; n = 0; const tt = t * (k < 2 ? 2 : 1); W = P.map((p, i) => { const q = mapC(H, p[0], p[1]), e = Math.hypot(p[2] - q[0], p[3] - q[1]) / tt; if (e < 1) { n++; return C[i] * (1 - e * e) ** 2; } return 0; }); }
    return { H, n };
  }
  function track(im, w, h, H, wide) {
    const q = half(im, w, h), a = step(q.d, q.w, q.h, H, .5, wide ? 5 : 8, 4, 70, .55); if (a.P.length < 10) return null;
    const A = robust(a.P, a.C, H, 5); if (!A || A.n < 9 || !sane(A.H, w, h)) return null;
    const b = step(im, w, h, A.H, 1, 3, 5, 130, .6); if (b.P.length < 12) return null;
    const B = robust(b.P, b.C, A.H, 2.5); if (!B || !spread(B, b.P) || B.n < 12 || B.n < b.tried * .14 || !sane(B.H, w, h)) return null; qual = B.n / b.tried; return B.H;
  }
  function spread(B, P) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { const q = mapC(B.H, p[0], p[1]); if (Math.hypot(q[0] - p[2], q[1] - p[3]) < 2.5) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } } return x1 - x0 > (CU ? .28 : .4) && y1 - y0 > .36 * AR; }
  // ---------- conferma: un punto per ogni casella, perché cornici e scritte comuni a più immagini non bastino ----------
  const CP = []; { const n = 9, nr = Math.round(n * AR), C = corners(LV[0].d, LV[0].w, LV[0].h, 5, 14, 40, 10).map((p) => [(p[0] + .5) / RW, (p[1] + .5) / RW, p[2]]).filter((p) => free(p[0], p[1])), g = {}; for (const p of C) { const k = Math.min(nr - 1, p[1] / AR * nr | 0) * n + Math.min(n - 1, p[0] * n | 0); if (!g[k] || g[k][2] < p[2]) g[k] = p; } CP.push(...Object.values(g)); }
  function simile(im, w, h, H) { let t = 0; for (const p of CP) { const q = mapC(H, p[0], p[1]); if (q[0] > 12 && q[1] > 12 && q[0] < w - 12 && q[1] < h - 12) t++; } const b = step(im, w, h, H, 1, 3, 5, 1e9, .5, CP); let n = 0; for (const p of b.P) { const q = mapC(H, p[0], p[1]); if (Math.hypot(q[0] - p[2], q[1] - p[3]) < 2.6) n++; } return t < 12 ? 1 : n / t; }
  let last = null, qual = 0, sicuro = false, prove = 0, som = 0;
  return {
    size: RN, points: TP.length,
    process(im, w, h) { const r = this.passo(im, w, h); if (!r.H) { sicuro = false; prove = 0; som = 0; return r; }
      if (!sicuro) { const v = simile(im, w, h, r.H); prove++; som += v; const m = som / prove; sicuro = v > .62 || (prove > 2 && m > .56) || (prove > 14 && m > .5); if (!sicuro && prove > 30) { last = null; prove = 0; som = 0; } } r.ok = sicuro; return r; },
    passo(im, w, h) { FW = w; FH = h; let old = null; if (last) { last = track(im, w, h, last); if (last && qual > .5) return { H: last, mode: 't', q: qual }; old = last; }
      // aggancio debole o perso: si ricontrolla su tutta l'immagine
      const q0 = qual, H = detect(im, w, h), N = H && track(im, w, h, H, true); if (N && (!old || qual >= q0 * .9)) last = N; else if (old) { last = q0 > .3 ? old : null; } else last = null;
      return { H: last, mode: 'd', raw: !!H, q: qual }; },
    reset() { last = null; sicuro = false; prove = 0; som = 0; }, corners: (H) => CORN.map(([x, y]) => map(H, x, y).slice(0, 2)),
  };
}
