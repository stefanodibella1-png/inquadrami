'use strict';
const LINES = ['Ehi, ciao! Ero solo un disegno.', 'Poi mi hai inquadrato, e adesso ti parlo.', 'Toccami: ti faccio sentire la voce!'];
const TICKLE = 'Ehi, mi fai il solletico!';
const A = __ATLAS__, AW = __AW__, AH = __AH__, RATIO = 1.414;
const TRACK_MASK = [0.46, 0.755, 0.83, 1.13];      // zona della maiolica: può contenere il codice, non si usa per l'aggancio
const cv = document.getElementById('c'), gl = cv.getContext('webgl2', { antialias: true, alpha: false }) || cv.getContext('webgl', { antialias: true, alpha: false });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sin = Math.sin, PI = Math.PI;
const back = (t) => { t = clamp(t) - 1; return 1 + 2.7 * t ** 3 + 1.7 * t * t; }, ease = (t) => t * t * (3 - 2 * t);
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/* ---------- WebGL ---------- */
const prog = (v, f, at) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); return p; };
const PS = prog('attribute vec3 p;attribute vec2 t;attribute vec4 k;uniform mat4 M;varying vec2 v;varying vec4 c;void main(){v=t;c=k;gl_Position=M*vec4(p,1.);}', 'precision mediump float;varying vec2 v;varying vec4 c;uniform sampler2D s;void main(){gl_FragColor=texture2D(s,v)*vec4(c.rgb*c.a,c.a);}', ['p', 't', 'k']);
const PV = prog('attribute vec2 p;uniform vec2 z;varying vec2 v;void main(){v=vec2(.5)+p*z*vec2(.5,-.5);gl_Position=vec4(p,0.,1.);}', 'precision mediump float;varying vec2 v;uniform sampler2D s;void main(){gl_FragColor=vec4(texture2D(s,v).rgb,1.);}', ['p']);
const uM = gl.getUniformLocation(PS, 'M'), uZ = gl.getUniformLocation(PV, 'z');
const MAXQ = 160, V = new Float32Array(MAXQ * 36), vb = gl.createBuffer(), ib = gl.createBuffer(), fb = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); { const I = new Uint16Array(MAXQ * 6); for (let i = 0; i < MAXQ; i++) I.set([0, 1, 2, 0, 2, 3].map((k) => k + i * 4), i * 6); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); }
gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V.byteLength, gl.DYNAMIC_DRAW);
const texture = (src, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); mip = mip && !!window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); } return t; };
let nq = 0, tex;
const flush = (t) => { if (!nq) return; gl.bindTexture(gl.TEXTURE_2D, t); gl.bufferSubData(gl.ARRAY_BUFFER, 0, V.subarray(0, nq * 36)); gl.drawElements(gl.TRIANGLES, nq * 6, gl.UNSIGNED_SHORT, 0); nq = 0; };
// quadrilatero: b = riquadro nel disegno, perno (px,py), spostamento, rotazione, scala, z verso chi guarda
function quad(b, u, z, px, py, dx, dy, rot, sx, sy, par, r = 1, g = 1, bl = 1, a = 1) {
  const c = Math.cos(rot), s = sin(rot); let o = nq++ * 36;
  for (let i = 0; i < 4; i++) {
    const L = i === 0 || i === 3, T = i < 2, ex = (b[0] + (L ? 0 : b[2]) - px) * sx, ey = (b[1] + (T ? 0 : b[3]) - py) * sy; let X = px + dx + ex * c - ey * s, Y = py + dy + ex * s + ey * c; if (par) [X, Y] = par(X, Y);
    V[o++] = X / 1000; V[o++] = Y / 1000; V[o++] = z; V[o++] = L ? u[0] : u[2]; V[o++] = T ? u[1] : u[3]; V[o++] = r; V[o++] = g; V[o++] = bl; V[o++] = a;
  }
}
const UV = {}; for (const k in A) { const b = A[k]; UV[k] = [b[4] / AW, b[5] / AH, (b[4] + b[6]) / AW, (b[5] + b[7]) / AH]; }
const layer = (k, z, o = {}) => { const b = A[k]; quad(b, UV[k], z, o.px ?? b[0] + b[2] / 2, o.py ?? b[1] + b[3] / 2, o.dx || 0, o.dy || 0, o.rot || 0, o.sx ?? 1, o.sy ?? 1, o.par, 1, 1, 1, o.a ?? 1); };
const sprite = (k, x, y, z, size, rot = 0, col) => { const h = size / 2; quad([x - h, y - h, size, size], UV[k], z, x, y, 0, 0, rot, 1, 1, null, ...(col || [1, 1, 1])); };
const aff = (px, py, dx, dy, rot, sx, sy) => { const c = Math.cos(rot), s = sin(rot); return (x, y) => { const a = (x - px) * sx, b = (y - py) * sy; return [px + dx + a * c - b * s, py + dy + a * s + b * c]; }; };

/* ---------- audio ---------- */
let ac, voice = false;
const pop = (f, to, d = .18, t = 'triangle', v = .18) => { if (!voice || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; o.type = t; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + d); };
const speak = (s) => { if (!voice || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = 'it-IT'; u.pitch = 1.5; u.rate = 1.05; const v = speechSynthesis.getVoices().find((x) => /^it/i.test(x.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch {} };

/* ---------- scena ---------- */
const S = { t: 0, line: -1, until: 1, say: 0, talking: false, jump: -9, bub: 0 }, bc = document.createElement('canvas'); bc.width = 1024; bc.height = 440; let bt;
function say(s) {
  const c = bc.getContext('2d'); c.clearRect(0, 0, 1024, 440); c.lineWidth = 12; c.lineJoin = 'round'; c.strokeStyle = '#1a1230'; c.fillStyle = '#fff'; c.beginPath(); c.roundRect ? c.roundRect(12, 12, 1000, 320, 60) : c.rect(12, 12, 1000, 320); c.fill(); c.stroke(); c.beginPath(); c.moveTo(150, 326); c.lineTo(120, 424); c.lineTo(260, 326); c.fill(); c.stroke(); c.fillRect(156, 312, 98, 20);
  c.fillStyle = '#1a1230'; c.font = '84px Lilita, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const R = ['']; for (const w of s.split(' ')) { const t = (R[R.length - 1] + ' ' + w).trim(); if (c.measureText(t).width > 900) R.push(w); else R[R.length - 1] = t; } R.forEach((r, i) => c.fillText(r, 512, 176 + (i - (R.length - 1) / 2) * 92));
  gl.deleteTexture(bt); bt = texture(bc, true); speak(s); S.say = S.t; S.talking = true; S.until = S.t + 1 + s.length * .07; pop(420, 760, .12);
}
const COL = [[1, .81, .2], [.9, .22, .23], [.9, .22, .23]];
function scene(dt) {
  const w0 = S.t; S.t += dt; const t = S.t, k = back(t / .6), van = aff(500, 1140, sin(t * .8) * 20 * k, -Math.abs(sin(t * 9)) * 5, sin(t * 9) * .003, 1, 1);
  if (w0 < .45 && t >= .45) pop(300, 900, .25);
  layer('sky', 0); layer('sun', .02 * k, { px: 500, py: 330, rot: t * .12 }); layer('etna', .05 * k, { dx: t < 1.1 ? sin(t * 60) * 3 : 0 });
  for (let i = 0; i < 34; i++) { const q = (t + i * .137) % 1.5, vx = sin(i * 12.9) * 220, vy = 420 + 200 * Math.abs(sin(i * 7.7)); sprite('dot', 500 + vx * q, 384 - vy * q + 420 * q * q, (.06 + q * .06) * k, (12 + 6 * (i % 3)) * (1 - q / 1.5) * clamp(t * 3), 0, COL[i % 3]); }
  for (let i = 0; i < 12; i++) { const q = (t * .22 + i / 12) % 1; sprite('puff', 500 + sin(i * 5) * 30 + q * 120, 360 - q * 360, (.055 + q * .05) * k, 130 * (.4 + q * 1.1) * clamp((1 - q) * 4)); }
  layer('town', .1 * k); layer('cactusL', .2 * k, { px: 108, py: 1080, rot: sin(t * 1.7) * .03 });
  layer('van', .17 * k, { par: van }); layer('crate', .17 * k, { par: van });
  for (const x of [292, 842]) { const b = A.wheel; quad([x - b[2] / 2, 1140 - b[3] / 2, b[2], b[3]], UV.wheel, .17 * k, x, 1140, 0, 0, sin(t * .8) * .6, 1, 1, van); }
  for (let i = 0; i < 4; i++) { const q = (t * .7 + i / 4) % 1; sprite('puff', 925 + q * 120, 1110 - q * 50, .17 * k, 50 * (.4 + q) * clamp((1 - q) * 3)); }
  layer('cactusR', .25 * k, { px: 930, py: 1370, rot: sin(t * 1.5 + 1) * .03 }); layer('sign', .22 * k);
  for (let i = 0; i < 7; i++) { const q = t - 1 - i * .62, x = sin(i * 2.4); if (q < 0) continue; const s = 2.3 + (i % 3) * .3, p = (q % (s + 2.6)) / s; if (p < 1) sprite('lemon', 650 + x * 420 * p, 700 - 1700 * p + 2100 * p * p, .18 + .4 * p, 100, -p * 7 * x); }
  // protagonista
  const wake = back((t - .45) / .5), up = t > .45, j = t - S.jump, hop = j < .6 ? sin(j / .6 * PI) : 0, talk = S.talking && t < S.until - .6, big = up ? 1 + .28 * wake : 1, sq = 1 + (talk ? sin(t * 16) * .018 : sin(t * 2.4) * .012);
  const H = aff(200, 1356, 0, -hop * 120, up ? -sin(t * 2.2) * .04 : 0, big * (2 - sq), big * sq), z = (.2 + (up ? .14 * wake : 0)) * k, open = up && t % 3.4 > .13;
  layer('armL', z, { par: H, px: 106, py: 1224, rot: up ? .25 + sin(t * 2.6) * .15 : 0 }); layer('armR', z, { par: H, px: 294, py: 1224, rot: up ? (talk ? -1.9 - sin(t * 9) * .35 : -.25 - sin(t * 2) * .1) : 0 });
  layer('body', z, { par: H }); layer(open ? 'eopen' : 'eclosed', z, { par: H }); layer('m' + (talk ? [1, 2, 0, 1, 2][Math.floor(t * 9) % 5] : 0), z, { par: H });
  S.hero = [H(100, 1080), H(300, 1360)];
  if (t > S.until) { if (S.line + 1 < LINES.length) say(LINES[++S.line]); else S.talking = false; }
  flush(tex); S.bub = S.talking ? back((t - S.say) / .3) : Math.max(0, S.bub - dt * 5);
  if (S.bub > .01 && bt) { quad([155, 738, 660, 284], [0, 0, 1, 1], .4 * k, 285, 1030, 0, -hop * 100, 0, S.bub, S.bub); flush(bt); }
}

/* ---------- posa: quattro angoli sullo schermo -> matrice 3D ---------- */
let W = 1, Hh = 1, focal = 1000; // pixel CSS
function homography(c) { // [0,1]x[0,RATIO] -> pixel
  const [a, b, d, e] = c, dx1 = b[0] - d[0], dx2 = e[0] - d[0], sx = a[0] - b[0] + d[0] - e[0], dy1 = b[1] - d[1], dy2 = e[1] - d[1], sy = a[1] - b[1] + d[1] - e[1], q = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / q, h = (dx1 * sy - sx * dy1) / q, r = 1 / RATIO;
  return [b[0] - a[0] + g * b[0], (e[0] - a[0] + h * e[0]) * r, a[0], b[1] - a[1] + g * b[1], (e[1] - a[1] + h * e[1]) * r, a[1], g, h * r, 1];
}
function matrix(c) {
  const H = homography(c), f = focal, x = W / 2, y = Hh / 2, col = (i) => { const w = H[6 + i]; return [(H[i] - x * w) / f, (H[3 + i] - y * w) / f, w]; }, a = col(0), b = col(1), l = 2 / (Math.hypot(...a) + Math.hypot(...b)), n = [-(a[1] * b[2] - a[2] * b[1]) * l, -(a[2] * b[0] - a[0] * b[2]) * l, -(a[0] * b[1] - a[1] * b[0]) * l], Z = [f * n[0] + x * n[2], f * n[1] + y * n[2], n[2]];
  const cl = (u, v, w) => [2 * u / W - w, w - 2 * v / Hh, 0, w]; return new Float32Array([...cl(H[0], H[3], H[6]), ...cl(H[1], H[4], H[7]), ...cl(...Z), ...cl(H[2], H[5], H[8])]);
}
function floatPose(t) { // il disegno fluttua al centro finché non si aggancia all'etichetta
  const s = Math.min(W * .8, Hh * .82 / RATIO), ry = sin(t * .9) * .3, rx = sin(t * .7) * .08, D = focal;
  return [[-.5, -.707], [.5, -.707], [.5, .707], [-.5, .707]].map(([u, v]) => { const X = u * s, Y = v * s, x = X * Math.cos(ry), z = -X * sin(ry), y = Y * Math.cos(rx) - z * sin(rx), q = Y * sin(rx) + z * Math.cos(rx), p = D / (D + q); return [W / 2 + x * p, Hh / 2 + (y + sin(t * 1.6) * 8) * p]; });
}

/* ---------- fotocamera e aggancio ---------- */
let video, stream, vt = [], front = 0, haveV = false, busy = false, worker, ready = false, pend = false, lastT = -1, pose = null, seen = -9, mixK = 0, now = 0, camTry = 0;
const small = document.createElement('canvas'), sc = small.getContext('2d', { alpha: false, willReadFrequently: true });
async function camera() {
  if (stream || camTry || !navigator.mediaDevices?.getUserMedia) return; camTry = 1;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    if (document.hidden) { s.getTracks().forEach((x) => x.stop()); return; }
    stream = s; video = document.createElement('video'); video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.srcObject = s; await video.play();
    try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {}
  } catch (e) { R.err = e.name; } finally { camTry = 0; }
}
function uploadVideo(i) { vt[i] ||= texture(null); gl.bindTexture(gl.TEXTURE_2D, vt[i]); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video); }
function grab() {
  if (!video || !video.videoWidth || video.readyState < 2 || video.currentTime === lastT || busy) return; lastT = video.currentTime;
  const vw = video.videoWidth, vh = video.videoHeight, s = Math.max(W / vw, Hh / vh), sw = W / s, sh = Hh / s; focal = .77 * Math.max(vw, vh) * s;
  uploadVideo(1 - front); if (!ready) { front = 1 - front; haveV = true; return; }
  const f = 640 / Math.max(W, Hh), w = Math.round(W * f / 2) * 2, h = Math.round(Hh * f / 2) * 2; if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
  sc.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h); const d = sc.getImageData(0, 0, w, h).data;
  busy = true; pend = true; if (!pose) { front = 1 - front; haveV = true; pend = false; } // in ricerca il video resta fluido
  worker.postMessage({ d: d.buffer, w, h }, [d.buffer]);
}
function result(m) {
  busy = false; if (pend) { front = 1 - front; pend = false; } R.ms = m.ms;
  if (!m.c) { if (now - seen > .4) pose = null; return; }
  const kx = W / m.w, ky = Hh / m.h, c = m.c.map(([x, y]) => [x * kx, y * ky]);
  if (pose) { const d = c.reduce((a, p, i) => a + Math.hypot(p[0] - pose[i][0], p[1] - pose[i][1]), 0) / 4, a = clamp(.3 + d / (W * .012), 0, 1); pose = pose.map((p, i) => [p[0] + (c[i][0] - p[0]) * a, p[1] + (c[i][1] - p[1]) * a]); } else { pose = c; R.found ||= performance.now(); }
  seen = now;
}

/* ---------- ciclo ---------- */
const R = window.__ar = { S, get pose() { return pose; }, get mix() { return mixK; }, frames: 0 };
function resize() { const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth || innerWidth; Hh = cv.clientHeight || innerHeight; cv.width = Math.round(W * d); cv.height = Math.round(Hh * d); if (!video) focal = .95 * Math.max(W, Hh); pose = null; }
let prev = 0, lastC;
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(.12, (ms - prev) / 1000 || 0); prev = ms; now += dt; R.frames++; if (cv.clientWidth !== W || cv.clientHeight !== Hh) resize(); grab();
  gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(.114, .31, .847, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND);
  if (haveV) { const vw = video.videoWidth, vh = video.videoHeight, s = Math.max(W / vw, Hh / vh); gl.useProgram(PV); gl.uniform2f(uZ, W / s / vw, Hh / s / vh); gl.bindTexture(gl.TEXTURE_2D, vt[front]); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  mixK = clamp(mixK + (pose ? dt / .4 : -dt / .5)); if (pose) lastC = pose; const F = floatPose(now), e = ease(mixK), c = mixK && lastC ? F.map((p, i) => [p[0] + (lastC[i][0] - p[0]) * e, p[1] + (lastC[i][1] - p[1]) * e]) : F; R.view = c;
  gl.useProgram(PS); gl.uniformMatrix4fv(uM, false, R.M = matrix(c)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 20); scene(dt);
}
addEventListener('pointerdown', (e) => {
  camera(); const first = !voice; if (first) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {} voice = true; }
  if (!R.M || !S.hero) return; const p = S.hero.map(([x, y]) => { const m = R.M, X = x / 1000, Y = y / 1000, Z = .34, w = m[3] * X + m[7] * Y + m[11] * Z + m[15]; return [((m[0] * X + m[4] * Y + m[8] * Z + m[12]) / w + 1) / 2 * W, (1 - (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / w) / 2 * Hh]; });
  const hit = e.clientX > Math.min(p[0][0], p[1][0]) && e.clientX < Math.max(p[0][0], p[1][0]) && e.clientY > Math.min(p[0][1], p[1][1]) && e.clientY < Math.max(p[0][1], p[1][1]);
  if (first) { S.jump = S.t; S.line = 0; say(LINES[0]); } else if (hit) { S.jump = S.t; pop(300, 1100, .3); say(TICKLE); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { try { speechSynthesis.cancel(); } catch {} stream?.getTracks().forEach((x) => x.stop()); stream = video = null; haveV = busy = false; pose = null; lastT = -1; } else camera(); });

camera();   // la richiesta parte subito, senza pulsante
document.fonts?.load('84px Lilita').catch(() => {});
img('atlas.webp').then((i) => { tex = texture(i, true); resize(); R.start = performance.now(); requestAnimationFrame(frame); });
img('target.webp').then((i) => {
  const c = document.createElement('canvas'), w = c.width = i.naturalWidth, h = c.height = i.naturalHeight, x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, w, h).data, src = document.getElementById('trk').textContent + `
const grey=(d,n)=>{const g=new Uint8Array(n);for(let i=0,p=0;i<n;i++,p+=4)g[i]=(d[p]*77+d[p+1]*150+d[p+2]*29)>>8;return g};let T;
onmessage=(e)=>{const m=e.data,d=new Uint8ClampedArray(m.d);if(!T){T=makeTracker(grey(d,m.w*m.h),m.w,m.h,m.mask);postMessage({ready:1});return}const t=performance.now(),r=T.process(grey(d,m.w*m.h),m.w,m.h);postMessage({c:r.H&&T.corners(r.H),w:m.w,h:m.h,ms:performance.now()-t})};`;
  worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); worker.onmessage = (e) => { if (e.data.ready) ready = true; else result(e.data); }; worker.postMessage({ d: d.buffer, w, h, mask: TRACK_MASK }, [d.buffer]);
});
