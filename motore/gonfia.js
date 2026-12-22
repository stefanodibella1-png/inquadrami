// Da una sagoma (canvas con trasparenza) a un solido 3D: vertici [x,y,z,nx,ny,nz] in millesimi di larghezza etichetta.
function gonfia(img, box, forma = 'tondo', volume = 1) {
  const [bx, by, bw, bh] = box, N = forma === 'tondo' ? 84 : 130, c = Math.max(bw, bh) / N, w = Math.ceil(bw / c) + 5, h = Math.ceil(bh / c) + 5, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  // riduzione graduale: ogni nodo vale la media dell'area
  let src = img, sw = img.width || img.naturalWidth, sh = img.height || img.naturalHeight; const tw = bw / c, th = bh / c;
  while (sw / tw > 2) { const q = document.createElement('canvas'); q.width = Math.ceil(sw / 2); q.height = Math.ceil(sh / 2); q.getContext('2d').drawImage(src, 0, 0, sw, sh, 0, 0, sw / 2, sh / 2); src = q; sw /= 2; sh /= 2; }
  const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, sw, sh, 2.5, 2.5, tw, th); const d = x.getImageData(0, 0, w, h).data, f = new Float32Array(w * h), n = w * h; for (let i = 0; i < n; i++) f[i] = d[i * 4 + 3] / 255;
  const I = .5, dentro = (i) => f[i] > I, z = new Float32Array(n);
  if (forma === 'tondo') { // equazione di Poisson: la forma di un palloncino
    for (let it = 0; it < 320; it++) for (let y = 1; y < h - 1; y++) for (let k = y * w + 1; k < y * w + w - 1; k++) if (f[k] > I) z[k] += 1.88 * ((z[k - 1] + z[k + 1] + z[k - w] + z[k + w] + 4) / 4 - z[k]);
    for (let i = 0; i < n; i++) z[i] = Math.min(150, Math.sqrt(Math.max(0, z[i])) * c * volume);
  } else { const t = new Float32Array(n).fill(1e6); for (let i = 0; i < n; i++) if (!dentro(i)) t[i] = 0; else for (const o of [-1, 1, -w, w]) if (!dentro(i + o)) t[i] = Math.min(t[i], (f[i] - I) / (f[i] - f[i + o] || 1));
    for (let y = 1; y < h - 1; y++) for (let q = 1; q < w - 1; q++) { const k = y * w + q; t[k] = Math.min(t[k], t[k - 1] + 1, t[k - w] + 1, t[k - w - 1] + 1.41, t[k - w + 1] + 1.41); } for (let y = h - 2; y > 0; y--) for (let q = w - 2; q > 0; q--) { const k = y * w + q; t[k] = Math.min(t[k], t[k + 1] + 1, t[k + w] + 1, t[k + w + 1] + 1.41, t[k + w - 1] + 1.41); }
    const cap = (forma === 'piatto' ? 9 : 46) * volume, r = Math.min(forma === 'piatto' ? 5 : 13, cap); for (let i = 0; i < n; i++) { const q = Math.min(1, t[i] * c / r); z[i] = dentro(i) ? cap * Math.sqrt(1 - (1 - q) ** 2) : 0; } }
  const V = [], T = [], nodo = new Int32Array(n).fill(-1), lato = new Map(), X = (q) => bx + (q - 2.5) * c + 0, Y = (q) => by + (q - 2.5) * c;
  const N3 = (a, b, e) => { const l = Math.hypot(a, b, e) || 1; return [a / l, b / l, e / l]; }, G = (k, a) => a[Math.min(n - 1, k + 1)] - a[Math.max(0, k - 1)], Gv = (k, a) => a[Math.min(n - 1, k + w)] - a[Math.max(0, k - w)];
  const vn = (k) => { if (nodo[k] < 0) { nodo[k] = V.length / 6; V.push(X(k % w + .5), Y((k / w | 0) + .5), z[k], ...N3(-G(k, z) / (2 * c), -Gv(k, z) / (2 * c), 1)); } return nodo[k]; };
  const ve = (a, b) => { const k = a < b ? a * n + b : b * n + a; let v = lato.get(k); if (v === undefined) { const t = (I - f[a]) / (f[b] - f[a]), gx = -(G(a, f) * (1 - t) + G(b, f) * t), gy = -(Gv(a, f) * (1 - t) + Gv(b, f) * t), l = Math.hypot(gx, gy) || 1; v = V.length / 6; V.push(X((a % w) * (1 - t) + (b % w) * t + .5), Y((a / w | 0) * (1 - t) + (b / w | 0) * t + .5), 0, ...N3(gx / l, gy / l, .25)); lato.set(k, v); } return v; };
  const tri = (a, b, e) => { const P = [a, b, e], o = []; for (let i = 0; i < 3; i++) { const p = P[i], q = P[(i + 1) % 3]; if (dentro(p)) o.push(vn(p)); if (dentro(p) !== dentro(q)) o.push(ve(p, q)); } for (let i = 2; i < o.length; i++) T.push(o[0], o[i - 1], o[i]); };
  for (let y = 0; y < h - 1; y++) for (let q = 0; q < w - 1; q++) { const k = y * w + q; if (f[k] <= I && f[k + 1] <= I && f[k + w] <= I && f[k + w + 1] <= I) continue; tri(k, k + 1, k + w + 1); tri(k, k + w + 1, k + w); }
  const alt = (px, py) => { const a = Math.max(1, Math.min(w - 2, Math.round((px - bx) / c + 2))), b = Math.max(1, Math.min(h - 2, Math.round((py - by) / c + 2))); return z[b * w + a]; };
  return { v: new Float32Array(V), i: new Uint16Array(T), alt };
}
