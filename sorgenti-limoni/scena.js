'use strict';
const LINES = ['Ehi, ciao! Ero solo un disegno.', 'Poi tu mi hai inquadrato, e adesso ti parlo!', 'Schiaccia un limone: ti regalo uno sconto!'];
const TICKLE = 'Ehi, mi fai il solletico!', REGALO = 'Splash! Eccolo, è tuo!';
const A = __ATLAS__, AW = __AW__, AH = __AH__, RATIO = 1.414;
const TRACK_MASK = [0.46, 0.755, 0.83, 1.13];      // zona della maiolica: può contenere il codice, non si usa per l'aggancio
const cv = document.getElementById('c'), gl = cv.getContext('webgl2', { antialias: true, alpha: false }) || cv.getContext('webgl', { antialias: true, alpha: false });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sin = Math.sin, PI = Math.PI;
const back = (t) => { t = clamp(t) - 1; return 1 + 2.7 * t ** 3 + 1.7 * t * t; }, ease = (t) => t * t * (3 - 2 * t);
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/* ---------- WebGL ---------- */
const prog = (v, f, at) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); } at.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); return p; };
// Ogni strato è un ritaglio del video: il pixel viene preso dal punto della carta dove lo strato è stampato.
// Solo ciò che la stampa nasconde (dietro ai personaggi) arriva dal disegno, corretto con la luce della scena.
const PS = prog(`attribute vec3 p;attribute vec2 t;attribute vec4 k;attribute vec2 q;attribute vec2 g;uniform mat4 M;varying vec2 v,u;varying vec4 c;varying vec2 e;void main(){v=t;c=k;u=q;e=g;gl_Position=M*vec4(p,1.);}`,
`precision highp float;varying vec2 v,u;varying vec4 c;varying vec2 e;uniform sampler2D s,m,r;uniform mat3 H,L;uniform vec3 O;uniform vec2 Z;uniform float vid;
void main(){vec4 a=texture2D(s,v,.5);float al=a.a;vec3 col=clamp(L*(a.rgb/max(al,.004))+O,0.,1.);
 float inn=step(.042,u.x)*step(u.x,.958)*step(.042,u.y)*step(u.y,1.372);al*=mix(inn,1.,e.y);
 if(vid>.5&&e.x>0.){vec3 h=H*vec3(u,1.);vec2 w=h.xy/h.z*Z+.5;vec2 b=step(vec2(.002),w)*step(w,vec2(.998));float f=texture2D(m,v).r*e.x*b.x*b.y;f=smoothstep(.25,.75,f);col=mix(col,texture2D(r,w).rgb,f);}
 gl_FragColor=vec4(col*c.rgb,1.)*al*c.a;}`, ['p', 't', 'k', 'q', 'g']);
// Solidi 3D: stessa pelle (video dal vivo + disegno), ma con volume, luce e profondità
const P3 = prog(`attribute vec3 p;attribute vec3 n;uniform mat4 M,T;uniform vec4 B,A;uniform vec2 S,D;uniform vec3 F;uniform float C;varying vec2 v,u;varying vec3 N,Q;void main(){vec2 o=p.xy/8000.+S-n.xy*dot(n.xy,n.xy)*F.x*C;u=o;v=(o-B.xy)/B.zw*A.zw+A.xy;vec4 q=T*vec4(p.xy/8000.,p.z/64000.*F.x*F.y,1.);Q=q.xyz;N=mat3(T)*vec3(n.xy*F.x,n.z*F.y);gl_Position=M*q;gl_Position.z=D.x*gl_Position.w+D.y;}`,
`precision highp float;varying vec2 v,u;varying vec3 N,Q;uniform sampler2D s,m,r;uniform mat3 H,L;uniform vec3 O,F,E;uniform vec2 Z;uniform vec4 G;uniform float vid;
void main(){vec4 a=texture2D(s,v,.3);float al=a.a;if(al<.04)discard;vec3 col=clamp(L*(a.rgb/max(al,.004))+O,0.,1.);
 float inn=step(.042,Q.x)*step(Q.x,.958)*step(.042,Q.y)*step(Q.y,1.372);al*=mix(inn,1.,G.y);
 if(vid>.5&&G.x>0.){vec3 h=H*vec3(u,1.);vec2 w=h.xy/h.z*Z+.5;vec2 b=step(vec2(.002),w)*step(w,vec2(.998));float f=texture2D(m,v).r*G.x*b.x*b.y;f=smoothstep(.25,.75,f);col=mix(col,texture2D(r,w).rgb,f);}
 col=mix(col,a.rgb/max(al/max(mix(inn,1.,G.y),.001),.004),G.w*F.x);
 vec3 n=normalize(N),V=normalize(E-Q),l=normalize(vec3(-.45,-.62,.64));if(dot(n,V)<0.)n=-n;float d=dot(n,l);
 float k=.5+.7*max(d,0.)+.12*min(d,0.);k/=.5+.7*l.z;k=mix(k,1.05,G.z);float sp=pow(max(dot(n,normalize(l+V)),0.),38.)*F.z,ri=pow(1.-max(dot(n,V),0.),3.);
 col=mix(col,col*mix(vec3(k*.92,k*.94,k*1.04),vec3(k),smoothstep(.6,1.1,k))*(1.-ri*.35)+sp,F.x);gl_FragColor=vec4(col,1.)*al;}`, ['p', 'n']);
const PV = prog('attribute vec2 p;uniform vec2 z;varying vec2 v;void main(){v=vec2(.5)+p*z*vec2(.5,-.5);gl_Position=vec4(p,0.,1.);}', 'precision mediump float;varying vec2 v;uniform sampler2D s;void main(){gl_FragColor=vec4(texture2D(s,v).rgb,1.);}', ['p']);
const U = {}; for (const n of ['M', 's', 'm', 'r', 'H', 'L', 'O', 'Z', 'vid']) U[n] = gl.getUniformLocation(PS, n);
const X3 = {}; for (const n of ['M', 'T', 'B', 'A', 'S', 'D', 'F', 'E', 'G', 'C', 's', 'm', 'r', 'H', 'L', 'O', 'Z', 'vid']) X3[n] = gl.getUniformLocation(P3, n);
const uZ = gl.getUniformLocation(PV, 'z');
const MAXQ = 220, V = new Float32Array(MAXQ * 52), vb = gl.createBuffer(), ib = gl.createBuffer(), fb = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); { const I = new Uint16Array(MAXQ * 6); for (let i = 0; i < MAXQ; i++) I.set([0, 1, 2, 0, 2, 3].map((k) => k + i * 4), i * 6); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); }
gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, V.byteLength, gl.DYNAMIC_DRAW);
const texture = (src, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); mip = mip && !!window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); } return t; };
let nq = 0, tex, vis;
const flush = (t) => { if (!nq) return; gl.bindTexture(gl.TEXTURE_2D, t); gl.bufferSubData(gl.ARRAY_BUFFER, 0, V.subarray(0, nq * 52)); gl.drawElements(gl.TRIANGLES, nq * 6, gl.UNSIGNED_SHORT, 0); nq = 0; };
// quadrilatero: b = riquadro nel disegno, perno (px,py), spostamento, rotazione, scala, z verso chi guarda
function quad(b, u, z, px, py, dx, dy, rot, sx, sy, par, r = 1, g = 1, bl = 1, a = 1, vis = 0, out = 1) {
  const c = Math.cos(rot), s = sin(rot); let o = nq++ * 52;
  for (let i = 0; i < 4; i++) {
    const L = i === 0 || i === 3, T = i < 2, ex = (b[0] + (L ? 0 : b[2]) - px) * sx, ey = (b[1] + (T ? 0 : b[3]) - py) * sy; let X = px + dx + ex * c - ey * s, Y = py + dy + ex * s + ey * c; if (par) [X, Y] = par(X, Y);
    V[o++] = X / 1000; V[o++] = Y / 1000; V[o++] = z; V[o++] = L ? u[0] : u[2]; V[o++] = T ? u[1] : u[3]; V[o++] = r; V[o++] = g; V[o++] = bl; V[o++] = a;
    V[o++] = (b[0] + (L ? 0 : b[2])) / 1000; V[o++] = (b[1] + (T ? 0 : b[3])) / 1000; V[o++] = vis; V[o++] = out;
  }
}
const UV = {}; for (const k in A) { const b = A[k]; UV[k] = [b[4] / AW, b[5] / AH, (b[4] + b[6]) / AW, (b[5] + b[7]) / AH]; }
const layer = (k, z, o = {}) => { const b = A[k], d = o.dark; quad(b, UV[k], z, o.px ?? b[0] + b[2] / 2, o.py ?? b[1] + b[3] / 2, o.dx || 0, o.dy || 0, o.rot || 0, o.sx ?? 1, o.sy ?? 1, o.par, ...(d ? [0, 0, 0, d] : [1, 1, 1, o.a ?? 1]), o.vis ?? 1, o.out ?? 0); };
// ombra sulla carta: più lo strato si solleva, più si allontana
const raised = (k, z, out, o = {}) => { if (z > .004) layer(k, .001, { ...o, dx: (o.dx || 0) + z * 70, dy: (o.dy || 0) + z * 90, dark: Math.min(.3, z * 2.4), out: 0 }); layer(k, z, { ...o, out }); };
const sprite = (k, x, y, z, size, rot = 0, col) => { const h = size / 2; quad([x - h, y - h, size, size], UV[k], z, x, y, 0, 0, rot, 1, 1, null, ...(col || [1, 1, 1])); };
const aff = (px, py, dx, dy, rot, sx, sy) => { const c = Math.cos(rot), s = sin(rot); return (x, y) => { const a = (x - px) * sx, b = (y - py) * sy; return [px + dx + a * c - b * s, py + dy + a * s + b * c]; }; };

/* ---------- solidi ---------- */
const MESH = __MESH__; let mv, mi, relief = 0;
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let v = 0; for (let k = 0; k < 4; k++) v += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = v; } return o; };
// posa di un solido: perno (px,py) nel disegno, spostamento, altezza z sopra la carta, rotazioni, scala
function posa({ px = 500, py = 707, dx = 0, dy = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, pz = 0 } = {}, par) {
  const a = Math.cos(rx), b = sin(rx), c = Math.cos(ry), d = sin(ry), e = Math.cos(rz), f = sin(rz), x = px / 1000, y = py / 1000;
  const R = [c * e, a * f + b * d * e, b * f - a * d * e, -c * f, a * e - b * d * f, b * e + a * d * f, d, -b * c, a * c], m = new Float32Array([R[0] * sx, R[1] * sx, R[2] * sx, 0, R[3] * sy, R[4] * sy, R[5] * sy, 0, R[6] * sz, R[7] * sz, R[8] * sz, 0, 0, 0, 0, 1]);
  for (let i = 0; i < 3; i++) m[12 + i] = -(m[i] * x + m[4 + i] * y + m[8 + i] * pz); m[12] += x + dx / 1000; m[13] += y + dy / 1000; m[14] += z + pz; return par ? mul(par, m) : m;
}
const punto = (T, x, y, z = 0) => { x /= 1000; y /= 1000; return [(T[0] * x + T[4] * y + T[8] * z + T[12]) * 1000, (T[1] * x + T[5] * y + T[9] * z + T[13]) * 1000, T[2] * x + T[6] * y + T[10] * z + T[14]]; };
let in3 = false;
function flat2d() { if (!in3) return; in3 = false; gl.disable(gl.DEPTH_TEST); gl.useProgram(PS); bind2(); }
function gruppo() { flush(tex); if (!in3) { in3 = true; gl.useProgram(P3); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.bindBuffer(gl.ARRAY_BUFFER, mv); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mi); for (let i = 2; i < 5; i++) gl.disableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 12, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 8); } gl.clear(gl.DEPTH_BUFFER_BIT); }
function solido(k, T, o = {}) { // back: anche il retro, per i solidi che si girano
  const [vo, nv, io, ni] = MESH.m[k], a = o.pelle || k, b = A[a], q = UV[a]; gl.uniformMatrix4fv(X3.T, false, T); gl.uniform4f(X3.B, b[0] / 1000, b[1] / 1000, b[2] / 1000, b[3] / 1000); gl.uniform4f(X3.A, q[0], q[1], q[2] - q[0], q[3] - q[1]); gl.uniform2f(X3.S, (o.ox || 0) / 1000, (o.oy || 0) / 1000);
  gl.vertexAttribPointer(0, 3, gl.SHORT, false, 12, vo * 12); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, vo * 12 + 8); const r = relief * (o.rel ?? 1), am = o.luce ?? 0, vi = o.vivo ?? .6; gl.uniform1f(X3.C, (o.bordo ?? 11) / 1000);
  if (o.back) { gl.uniform3f(X3.F, r, -1, o.gloss ?? .35); gl.uniform4f(X3.G, 0, o.out ?? 0, am, vi); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, io * 2); }
  gl.uniform3f(X3.F, r, 1, o.gloss ?? .35); gl.uniform4f(X3.G, o.vis ?? 1, o.out ?? 0, am, vi); gl.drawElements(gl.TRIANGLES, ni, gl.UNSIGNED_SHORT, io * 2);
}
const ombra = (x, y, w, h, a) => quad([x - w / 2, y - h / 2, w, h], UV.soft, .002, x, y, 0, 0, 0, 1, 1, null, 0, 0, 0, a);

/* ---------- audio ---------- */
let ac, voice = false;
const pop = (f, to, d = .18, t = 'triangle', v = .18) => { if (!voice || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime; o.type = t; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + d); };
const FRASI = [...LINES, TICKLE, REGALO], clip = [], raw = FRASI.map((_, i) => fetch('v' + i + '.mp3').then((r) => r.arrayBuffer()).catch(() => null)); let nodo;
const zitto = () => { try { nodo?.stop(); } catch {} nodo = null; };
async function carica() { for (let i = 0; i < raw.length; i++) { const b = await raw[i]; if (b && !clip[i]) try { clip[i] = await new Promise((ok, no) => ac.decodeAudioData(b.slice(0), ok, no)); } catch {} } }
function speak(f) { zitto(); const c = clip[FRASI.indexOf(f)]; if (!voice || !ac || !c) return; nodo = ac.createBufferSource(); nodo.buffer = c; nodo.connect(ac.destination); nodo.start(); }

/* ---------- scena ---------- */
const S = { t: 0, line: -1, until: .95, say: 0, lock: 0, talking: false, jump: -9, bub: 0 }, bc = document.createElement('canvas'); bc.width = 1024; bc.height = 440; let bt;
function say(s) {
  const c = bc.getContext('2d'); c.clearRect(0, 0, 1024, 440); c.lineWidth = 12; c.lineJoin = 'round'; c.strokeStyle = '#1a1230'; c.fillStyle = '#fff'; c.beginPath(); c.roundRect ? c.roundRect(12, 12, 1000, 320, 60) : c.rect(12, 12, 1000, 320); c.fill(); c.stroke(); c.beginPath(); c.moveTo(150, 326); c.lineTo(120, 424); c.lineTo(260, 326); c.fill(); c.stroke(); c.fillRect(156, 312, 98, 20);
  c.fillStyle = '#1a1230'; c.font = '84px Lilita, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const R = ['']; for (const w of s.split(' ')) { const t = (R[R.length - 1] + ' ' + w).trim(); if (c.measureText(t).width > 900) R.push(w); else R[R.length - 1] = t; } R.forEach((r, i) => c.fillText(r, 512, 176 + (i - (R.length - 1) / 2) * 92));
  gl.deleteTexture(bt); bt = texture(bc, true); speak(s); S.say = S.t; S.talking = true; S.until = S.t + .75 + (clip[FRASI.indexOf(s)]?.duration || s.length * .065); pop(420, 760, .12);
}
const COL = [[1, .81, .2], [.9, .22, .23], [.9, .22, .23]];
const W0 = .5; // il limone apre gli occhi
function scene(dt) {
  const w0 = S.t; S.t += dt; const t = S.t, on = (a, d) => ease(clamp((t - a) / d)), after = (a) => Math.max(0, t - a), lift = ease(clamp(S.lock / .5)), su = (a, d = .7) => t > a ? back((t - a) / d) * lift : 0;
  if (w0 < W0 && t >= W0) pop(300, 900, .25); if (w0 < 1.1 && t >= 1.1) pop(180, 620, .5, 'sine', .25);
  // la carta
  relief = 1; layer('sky', 0, { out: 1 });
  // sole: un disco spesso che si stacca e gira
  const s0 = su(2, .9); if (s0 > .01) ombra(500 + 25 * s0, 330 + 35 * s0, 620, 620, .28 * s0); gruppo();
  solido('sun', posa({ px: 500, py: 330, z: .05 * s0, rz: after(2) * .16 * on(2, .8), rx: sin(after(2) * .9) * .1 * s0, ry: sin(after(2) * .7) * .14 * s0 }), { rel: s0, back: s0 > .1, bordo: 6 });
  // vulcano: la montagna cresce verso chi guarda
  const e0 = su(1.7, 1), qk = t > 1.1 && t < 2 ? sin(t * 60) * 3 * on(1.1, .3) : 0; gruppo(); solido('etna', posa({ dx: qk, sz: 1 + e0 * .25 }), { rel: e0, gloss: .08, bordo: 6 }); flat2d();
  const cr = .1 * e0; if (t > 1.8) for (let i = 0; i < 34; i++) { const n = t - 1.8 + i * .137, q = n % 1.5; if (t - 1.8 < q) continue; const vx = sin(i * 12.9) * 240, vy = 380 + 220 * Math.abs(sin(i * 7.7)), vz = .1 + .34 * Math.abs(sin(i * 3.3)); sprite('dot', 500 + vx * q, 384 - vy * q + 420 * q * q, cr + vz * q - .1 * q * q, (14 + 8 * (i % 3)) * (1 - q / 1.5), 0, COL[i % 3]); }
  const f = on(1, 1.5); if (f < 1) layer('smoke', cr, { px: 505, py: 360, dy: -f * 90, dx: f * 40, sx: 1 + f * .35, sy: 1 + f * .35, a: 1 - f });
  if (t > 1.1) { gruppo(); for (let i = 0; i < 12; i++) { const n = t - 1.1, q = (n * .2 + i / 12) % 1; if (n * .2 < q) continue; const g = (.35 + q * 1.15) * clamp((1 - q) * 4); solido('puff', posa({ px: 64, py: 64, dx: 436 + sin(i * 5) * 34 + q * 120, dy: 296 - q * 380, z: cr + q * .2, sx: g, sy: g, sz: g }), { vis: 0, out: 1, gloss: .04, luce: .5, bordo: 8 }); } }
  // paese: case che si alzano come un libro pop-up
  const p0 = su(2.3); gruppo(); solido('town', posa({}), { rel: p0, gloss: .08, bordo: 5, vivo: .4 }); flat2d();
  const c0 = su(2.4), c1 = su(2.5); if (c0 > .01) ombra(128, 1000, 230, 330, .3 * c0); gruppo(); solido('cactusL', posa({ px: 108, py: 1080, z: .05 * c0, rz: sin(after(2.4) * 1.7) * .04, ry: sin(after(2.4) * 1.1) * .3 * c0 }), { rel: c0, out: on(2.4, .5), back: c0 > .1, gloss: .2 }); flat2d();
  // furgoncino: esce dal foglio e fa vedere i fianchi
  const v0 = su(2.7, .9), en = on(2.8, .6), vt_ = after(2.7), V3 = posa({ px: 540, py: 1130, dx: sin(vt_ * .8) * 18, dy: -Math.abs(sin(vt_ * 9)) * 4 * en, z: .1 * v0, ry: sin(vt_ * .75) * .42 * v0, rx: -.1 * v0, rz: sin(vt_ * 9) * .004 * en }), vo = { back: v0 > .1, rel: v0, out: on(2.7, .5), vivo: 0, luce: .15 };
  { const b = A.van, u = UV.van, y = 1134, k = u[1] + (y - b[1]) / b[3] * (u[3] - u[1]); quad([b[0], y, b[2], b[1] + b[3] - y], [u[0], k, u[2], u[3]], 0, 500, y, 0, 0, 0, 1, 1, null, 1, 1, 1, 1, 1); }
  if (v0 > .01) ombra(570, 1010, 860, 520, .36 * v0); gruppo(); solido('van', V3, vo); solido('crate', V3, { ...vo, gloss: .15, vivo: .6 }); [[292, 'wheel', 0], [842, 'wheel2', 550]].forEach(([x, k, o]) => solido('wheel', posa({ px: 292, py: 1140, dx: x - 292, z: .052 * v0, rz: sin(vt_ * .8) * .6 }, V3), { ...vo, pelle: k, ox: o, vivo: .6, bordo: 6 }));
  if (t > 3) for (let i = 0; i < 4; i++) { const q = (t * .7 + i / 4) % 1, g = .4 * (.4 + q) * clamp((1 - q) * 3) * en, w = punto(V3, 925, 1110); solido('puff', posa({ px: 64, py: 64, dx: w[0] - 64 + q * 120, dy: w[1] - 64 - q * 50, z: w[2], sx: g, sy: g, sz: g }), { vis: 0, out: 1, gloss: .04, luce: .5, bordo: 8 }); } flat2d();
  if (c1 > .01) ombra(940, 1230, 230, 330, .3 * c1); gruppo(); solido('cactusR', posa({ px: 930, py: 1370, z: .09 * c1, rz: sin(after(2.5) * 1.5) * .04, ry: -sin(after(2.5) * 1.2) * .3 * c1 }), { rel: c1, out: on(2.5, .5), back: c1 > .1, gloss: .2 }); flat2d();
  const g0 = su(2.2); if (g0 > .01) ombra(615, 1275, 600, 190, .34 * g0); gruppo(); solido('sign', posa({ px: 604, py: 1374, z: .1 * g0, rx: .1 * g0, ry: sin(after(2.2) * .9) * .12 * g0 }), { rel: g0, back: g0 > .1, gloss: .12 }); flat2d();
  // protagonista: apre gli occhi, si gonfia, salta fuori e fa una giravolta
  const up = t > W0, gonf = t > .75 ? back((t - .75) / .5) * lift : 0, fuori = t > 1.1 ? ease(clamp((t - 1.1) / .8)) * lift : 0, j = t - S.jump, jp = clamp(j / .8), hop = Math.max(j < .8 ? sin(jp * PI) : 0, t > 1.1 && t < 1.9 ? sin((t - 1.1) / .8 * PI) : 0), talk = S.talking && t < S.until - .6;
  const twitch = t > .25 && t < .8 ? sin(t * 45) * .025 : 0, giro = (t > 1.1 && t < 2 ? ease(clamp((t - 1.1) / .85)) : 0) * 2 * PI * (t < 1.95 ? 1 : 0) + (j < .8 ? ease(jp) * 2 * PI : 0), big = 1 + .28 * fuori, sq = 1 + (talk ? sin(t * 16) * .02 : sin(after(1.9) * 2.4) * .014) - twitch, live = on(1.1, .5), z = .3 * fuori + hop * .1;
  const B3 = posa({ px: 200, py: 1356, dy: -hop * 130, z, pz: 0, ry: giro + sin(after(2) * 1.1) * .32 * fuori, rx: -.08 * fuori, rz: -sin(after(1.9) * 2.2) * .04 - twitch, sx: big * (2 - sq), sy: big * sq, sz: big });
  const sh = 1 + fuori * .25 - hop * .35; layer('hsh', 0, { px: 200, py: 1356, sx: sh, sy: sh, dx: z * 60, a: 1 - hop * .4 }); if (fuori > .01) ombra(210 + z * 110, 1260 + z * 130, 300, 340, .42 * fuori);
  if (t < 1.6) { const q = on(W0, 1); layer('zzz', z, { px: 290, py: 1090, dy: -q * 130, dx: q * 40, sx: 1 + q * .4, sy: 1 + q * .4, a: 1 - q }); }
  gruppo(); const bo = { rel: gonf, out: live, back: fuori > .02, gloss: .45, vivo: .7 }, w1 = (.25 + sin(t * 2.6) * .15) * live, w2 = (talk ? -1.9 - sin(t * 9) * .35 : -.25 - sin(t * 2) * .1) * live;
  solido('body', B3, bo); solido('armL', posa({ px: 106, py: 1224, z: .01 * gonf, rz: w1, ry: -.3 * live }, B3), bo); solido('armR', posa({ px: 294, py: 1224, z: .01 * gonf, rz: w2, ry: .3 * live }, B3), bo);
  const open = up && !(t % 3.4 < .13 && t > 2), lid = clamp((t - W0) / .22), fo = { rel: gonf, out: live, vis: 0, gloss: .1, bordo: 0, vivo: .7 };
  if ((!haveV || gonf > .3) && !talk) solido('m0', B3, fo); if ((!haveV || gonf > .3) && !open) solido('eclosed', B3, fo);
  if (open) solido('eopen', lid < 1 ? posa({ px: 200, py: 1198, sy: lid }, B3) : B3, { ...fo, gloss: .7 });
  if (talk) { solido('patch', B3, { ...bo, back: false, pelle: 'body', oy: -103 }); solido('m' + [1, 2, 0, 1, 2][Math.floor(t * 9) % 5], B3, fo); }
  flat2d(); S.hero = [punto(B3, 95, 1080, .05), punto(B3, 305, 1360, .05)];
  if (t > S.until) { if (S.line + 1 < LINES.length) say(LINES[++S.line]); else S.talking = false; }
  limoni(dt, lift);
  flush(tex); S.bub = S.talking ? back((t - S.say) / .3) : Math.max(0, S.bub - dt * 5);
  if (S.bub > .01 && bt) { gl.uniformMatrix3fv(U.L, false, [1, 0, 0, 0, 1, 0, 0, 0, 1]); gl.uniform3f(U.O, 0, 0, 0); quad([155, 738, 660, 284], [0, 0, 1, 1], .48 * lift, 285, 1010, 0, -hop * 100, 0, S.bub, S.bub); flush(bt); }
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
let frameKeep, video, stream, vt = [], front = 0, haveV = false, busy = false, worker, ready = false, pend = false, lastT = -1, pose = null, seen = -9, now = 0, camTry = 0;
const small = document.createElement('canvas'), sc = small.getContext('2d', { alpha: false, willReadFrequently: true });
async function camera() {
  if (stream || camTry || !navigator.mediaDevices?.getUserMedia) return; camTry = 1;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    if (document.hidden) { s.getTracks().forEach((x) => x.stop()); return; }
    stream = s; video = document.createElement('video'); video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.srcObject = s; await video.play(); ac?.resume().then(attiva).catch(() => {}); // iPhone: con la fotocamera accesa l'audio può partire da solo
   
    try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {}
  } catch (e) { R.err = e.name; } finally { camTry = 0; }
}
function uploadVideo(i) { vt[i] ||= texture(null); gl.bindTexture(gl.TEXTURE_2D, vt[i]); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video); }
function grab() {
  if (!video || !video.videoWidth || video.readyState < 2 || video.currentTime === lastT || busy) return; lastT = video.currentTime;
  const vw = video.videoWidth, vh = video.videoHeight, s = Math.max(W / vw, Hh / vh), sw = W / s, sh = Hh / s; focal = .77 * Math.max(vw, vh) * s;
  uploadVideo(1 - front); if (!ready) { front = 1 - front; haveV = true; return; }
  const f = 640 / Math.max(W, Hh), w = Math.round(W * f / 2) * 2, h = Math.round(Hh * f / 2) * 2; if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
  sc.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h); const d = sc.getImageData(0, 0, w, h).data; const keep = now - lit > .25 ? d.slice() : null; if (keep) frameKeep = keep;
  busy = true; pend = true; if (!pose) { front = 1 - front; haveV = true; pend = false; } // in ricerca il video resta fluido
  worker.postMessage({ d: d.buffer, w, h }, [d.buffer]);
}
function result(m) {
  busy = false; if (pend) { front = 1 - front; pend = false; } R.ms = m.ms;
  if (!m.c) { if (now - seen > .4) pose = null; return; }
  if (frameKeep) { frameRGB = { d: frameKeep, w: m.w, h: m.h, c: m.c }; frameKeep = null; }
  const kx = W / m.w, ky = Hh / m.h, c = m.c.map(([x, y]) => [x * kx, y * ky]);
  if (pose) { const d = c.reduce((a, p, i) => a + Math.hypot(p[0] - pose[i][0], p[1] - pose[i][1]), 0) / 4, a = clamp(.3 + d / (W * .012), 0, 1); pose = pose.map((p, i) => [p[0] + (c[i][0] - p[0]) * a, p[1] + (c[i][1] - p[1]) * a]); } else { pose = c; R.found ||= performance.now(); }
  seen = now;
}

/* ---------- luce della scena ---------- */
let LM = [1, 0, 0, 0, 1, 0, 0, 0, 1], LO = [0, 0, 0], ref, frameRGB, lit = -9;
function light() {
  if (!ref || !frameRGB || now - lit < .25) return; const first = lit < 0; lit = now; const { d, w, h, c } = frameRGB; if (!c) return;
  const H = homography(c), P = [];
  for (let j = 0; j < 30; j++) for (let i = 0; i < 21; i++) {
    const x = (i + .5) / 21, y = (j + .5) / 30 * RATIO; if (x > .44 && x < .85 && y > .74 && y < 1.15) continue; const q = H[6] * x + H[7] * y + 1, X = Math.round((H[0] * x + H[1] * y + H[2]) / q), Y = Math.round((H[3] * x + H[4] * y + H[5]) / q); if (X < 2 || Y < 2 || X >= w - 2 || Y >= h - 2) continue;
    const u = x * ref.w | 0, v = Math.min(ref.h - 3, y * ref.w | 0), A = (v * ref.w + u) * 4, B = (Y * w + X) * 4; let flat = 0; for (const o of [-8, 8, -8 * ref.w, 8 * ref.w]) flat = Math.max(flat, Math.abs(ref.d[A + o] - ref.d[A]) + Math.abs(ref.d[A + o + 1] - ref.d[A + 1]) + Math.abs(ref.d[A + o + 2] - ref.d[A + 2])); if (flat > 40) continue; // solo zone di colore pieno
    P.push([ref.d[A] / 255, ref.d[A + 1] / 255, ref.d[A + 2] / 255, d[B] / 255, d[B + 1] / 255, d[B + 2] / 255]);
  }
  if (P.length < 60) return; const nl = [], no = [];
  for (let ch = 0; ch < 3; ch++) {
    let k = [0, 0, 0, 0]; k[ch] = 1;
    for (let it = 0; it < 5; it++) { // i punti bruciati contano solo se il modello è troppo scuro: così il bianco resta bianco
      const N = Array.from({ length: 4 }, () => [0, 0, 0, 0, 0]);
      for (const p of P) { const r = [p[0], p[1], p[2], 1], o = p[3 + ch], m = r[0] * k[0] + r[1] * k[1] + r[2] * k[2] + k[3], e = Math.abs(m - o); if (o > .97 && it && m >= .97) continue; const g = it > 1 ? 1 / (1 + (e / .08) ** 2) : 1; for (let a = 0; a < 4; a++) { for (let b = 0; b < 4; b++) N[a][b] += g * r[a] * r[b]; N[a][4] += g * r[a] * Math.max(o, o > .97 ? 1.02 : 0); } }
      const l = P.length * .01; for (let a = 0; a < 3; a++) { N[a][a] += l; N[a][4] += a === ch ? l : 0; } N[3][3] += l * .2;
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) if (r !== c) { const f = N[r][c] / N[c][c]; for (let z = c; z < 5; z++) N[r][z] -= f * N[c][z]; } k = N.map((r, a) => r[4] / r[a]);
    } nl.push(k[0], k[1], k[2]); no.push(k[3]);
  }
  const g = first ? 1 : .3; LM = LM.map((m, i) => m + (nl[(i % 3) * 3 + (i / 3 | 0)] - m) * g); LO = LO.map((m, i) => m + (no[i] - m) * g);
}

/* ---------- limoni che cadono: a terra si possono schiacciare ---------- */
const card = document.getElementById('coupon'), B_ = { lim: [], gocce: [], n: 0, prox: 2.9, chiuso: true, on: 0 };
const POSTI = [610, 430, 860, 520, 740, 960, 660, 380, 800], TERRA = 1352, GRAV = 2700, A_TERRA = 7; // secondi di riposo prima di sparire
try { ac = new (window.AudioContext || window.webkitAudioContext)(); carica(); } catch {}
const attiva = () => { if (voice || ac?.state !== 'running') return; voice = true; if (S.t > .95 && B_.chiuso) riparti(); }; if (ac) ac.onstatechange = attiva;
function riparti() { S.jump = S.t; S.line = 0; say(LINES[0]); }
function sblocca() { if (voice) return false; try { ac.resume(); const b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, 22050); b.connect(ac.destination); b.start(); } catch {} voice = true; return true; }
function limoni(dt, lift) {
  if (S.t > B_.prox && B_.lim.filter((l) => l.st < 2).length < 6) { // un nuovo limone salta dal cassone
    const i = B_.n++, tx = POSTI[i % 9], vy = -900 - (i * 137) % 260, y = 690, T = (-vy + Math.sqrt(vy * vy + 2 * GRAV * (TERRA - y))) / GRAV, x = 560 + (i * 83) % 240;
    B_.lim.push({ x, y, z: .17, vy, vx: (tx - x) / T, vz: (.26 + (i % 3) * .05 - .17) / T, r: i, ry: i * 1.7, rx: 0, st: 0, t: 0, b: 0, lato: i % 2 ? 1 : -1 }); B_.prox = S.t + (B_.n < 4 ? .55 : 1.15);
  }
  for (const l of B_.lim) {
    l.t += dt;
    if (l.st === 0) { const h = Math.min(dt, .05); l.vy += GRAV * h; l.x += l.vx * h; l.y += l.vy * h; l.z += l.vz * h; l.r += (l.vx * .006 + 3 * l.lato) * h; l.rx += 5 * h * (l.b ? .3 : 1); if (l.y >= TERRA && l.vy > 0) { l.y = TERRA; l.b++; pop(170 - l.b * 20, 70, .09, 'sine', .1 / l.b); l.vy *= -.36; l.vx *= .3; l.vz *= .2; if (l.b > 2 || l.vy > -120) { l.st = 1; l.t = 0; l.r0 = l.r; l.rx0 = l.rx; } } }
    else if (l.st === 1) { // si adagia su un fianco
      const k = ease(clamp(l.t / .35)), g = 2 * PI, r1 = Math.round((l.r0 - 1.25 * l.lato) / g) * g + 1.25 * l.lato, x1 = Math.round(l.rx0 / g) * g; l.r = l.r0 + (r1 - l.r0) * k; l.rx = l.rx0 + (x1 - l.rx0) * k; if (l.t > A_TERRA) { l.st = 3; l.t = 0; } }
  }
  B_.lim = B_.lim.filter((l) => !(l.st === 2 && l.t > 1.3) && !(l.st === 3 && l.t > .35)); if (!B_.lim.length) return;
  flat2d(); for (const l of B_.lim) { const q = clamp((l.y - 700) / (TERRA - 700)), a = l.st === 3 ? 1 - l.t / .35 : l.st === 2 ? clamp(1.3 - l.t) : 1, w = 190 - 60 * (1 - q); quad([l.x - w / 2, 1392 - 17, w, 40], UV.soft, l.z, l.x, 1392, 0, 0, 0, 1, 1, null, 0, 0, 0, .6 * q * q * a); }
  gruppo(); for (const l of B_.lim) {
    let sx = 1.18, sy = 1.18, dy = 0, p = 0; if (l.st === 2) { p = l.t < .07 ? l.t / .07 : 1; const f = clamp((1.3 - l.t) / .3); sx = 1.18 * (1 + .55 * p) * f; sy = 1.18 * (1 - .72 * p) * f; dy = 38 * p; } else if (l.st === 3) sx = sy = 1.18 * (1 - l.t / .35);
    else if (l.st === 1) { const w = l.t % 2.2; if (w > 1.7) dy = -Math.abs(sin((w - 1.7) / .5 * PI)) * 16; } // un saltello ogni tanto: invita a toccarlo
    const M = posa({ px: 0, py: 0, dx: l.x, dy: l.y + dy, z: l.z, sx, sy }), G = posa({ px: 64, py: 72, dx: -64, dy: -72, rx: l.rx, ry: l.ry, rz: l.r }); solido('lemon', mul(M, G), { back: true, vis: 0, out: 1, gloss: .4, vivo: .85, bordo: 12 });
    const m = R.M, X = l.x / 1000, Y = (l.y + dy) / 1000, w = m[3] * X + m[7] * Y + m[11] * l.z + m[15]; l.sx = ((m[0] * X + m[4] * Y + m[8] * l.z + m[12]) / w + 1) / 2 * W; l.sy = (1 - (m[1] * X + m[5] * Y + m[9] * l.z + m[13]) / w) / 2 * Hh; l.sr = Math.abs(m[0] * .06 / w) * W / 2;
  } flat2d();
}
function schizzo(x, y, k) { for (let i = 0; i < 34; i++) { const a = i * 2.4, v = (130 + (i * 97 % 330)) * k; B_.gocce.push({ x, y, u: Math.cos(a) * v, w: -Math.abs(sin(a)) * v - 190 * k, r: (6 + (i * 7) % 15) * k, t: 0 }); } pop(520, 70, .28, 'sawtooth', .16); pop(900, 240, .22, 'sine', .2); navigator.vibrate?.(35); }
function schiaccia(px, py) { // il limone più vicino al dito
  if (!B_.chiuso) return false; let best = null, bd = 1e9; for (const l of B_.lim) { if (l.st > 1 || !l.sr) continue; const d = Math.hypot(px - l.sx, py - l.sy); if (d < Math.max(46, l.sr * 1.6) && d < bd) { bd = d; best = l; } }
  if (!best) return false; best.st = 2; best.t = 0; best.y = TERRA > best.y + 200 ? best.y : TERRA; B_.chiuso = false; schizzo(best.sx, best.sy, clamp(best.sr / 34, .6, 1.3)); S.jump = S.t; S.line = LINES.length - 1; say(REGALO);
  setTimeout(() => { card.hidden = false; document.getElementById('copia').textContent = 'Copia il codice'; document.getElementById('chiudi').focus({ preventScroll: true }); pop(500, 1300, .3); }, 750); return true;
}
card.addEventListener('pointerdown', (e) => e.stopPropagation());
document.getElementById('copia').onclick = async (e) => { const c = document.getElementById('codice').textContent; try { await navigator.clipboard.writeText(c); e.target.textContent = 'Codice copiato'; } catch { const r = document.createRange(); r.selectNodeContents(document.getElementById('codice')); getSelection().removeAllRanges(); getSelection().addRange(r); e.target.textContent = 'Codice selezionato'; } };
const chiudi = () => { card.hidden = true; B_.chiuso = true; }; document.getElementById('chiudi').onclick = chiudi; addEventListener('keydown', (e) => { if (e.key === 'Escape' && !card.hidden) chiudi(); });
// disegno in pixel dello schermo: gocce di succo e invito a toccare durante l'accensione della fotocamera
function sopra(dt) {
  B_.on = clamp(B_.on + (!S.t && !voice ? dt / .4 : -dt / .2)); if (!B_.on && !B_.gocce.length) return;
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE0); gl.disable(gl.DEPTH_TEST); in3 = false; gl.useProgram(PS); bind2();
  gl.uniformMatrix4fv(U.M, false, new Float32Array([2000 / W, 0, 0, 0, 0, -2000 / Hh, 0, 0, 0, 0, 0, 0, -1, 1, 0, 1])); gl.uniform1f(U.vid, 0); gl.uniformMatrix3fv(U.L, false, [1, 0, 0, 0, 1, 0, 0, 0, 1]); gl.uniform3f(U.O, 0, 0, 0); gl.uniform1i(U.s, 0); gl.uniform1i(U.m, 1); gl.uniform1i(U.r, 2);
  if (B_.on) { const ok = !!document.fonts?.check('84px Lilita'); if (!B_.tx || B_.f !== ok) { B_.f = ok; const c = document.createElement('canvas'); c.width = 640; c.height = 128; const x = c.getContext('2d'); x.font = '62px Lilita, Impact, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Tocca per la voce', 320, 66); gl.deleteTexture(B_.tx); B_.tx = texture(c, true); } const w = Math.min(230, W * .6), h = w * .2, a = B_.on * (.75 + .25 * sin(now * 4)); quad([W / 2 - w / 2, Hh / 2 - h / 2, w, h], [0, 0, 1, 1], 0, W / 2, Hh / 2, 0, 0, 0, 1, 1, null, 1, 1, 1, a); flush(B_.tx); }
  B_.gocce = B_.gocce.filter((d) => (d.t += dt) < 1.4); for (const d of B_.gocce) { d.w += 1300 * dt; d.x += d.u * dt; d.y += d.w * dt; sprite('dot', d.x, d.y, 0, d.r * (1 - d.t / 1.6), 0, [1, .86, .25]); } flush(tex);
}

/* ---------- ciclo ---------- */
const R = window.__ar = { S, B: B_, get pose() { return pose; }, frames: 0 };
function resize() { const d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth || innerWidth; Hh = cv.clientHeight || innerHeight; cv.width = Math.round(W * d); cv.height = Math.round(Hh * d); if (!video) focal = .95 * Math.max(W, Hh); pose = null; }
let prev = 0, lastC;
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(.12, (ms - prev) / 1000 || 0); prev = ms; now += dt; R.frames++; if (cv.clientWidth !== W || cv.clientHeight !== Hh) resize(); grab();
  gl.viewport(0, 0, cv.width, cv.height); R.err ? gl.clearColor(.114, .31, .847, 1) : gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  if (haveV) { const vw = video.videoWidth, vh = video.videoHeight, s = Math.max(W / vw, Hh / vh); gl.useProgram(PV); gl.uniform2f(uZ, W / s / vw, Hh / s / vh); gl.bindTexture(gl.TEXTURE_2D, vt[front]); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); for (let i = 2; i < 5; i++) gl.disableVertexAttribArray(i); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  if (pose) lastC = pose; const held = lastC && now - seen < .5; if (!held && !R.err) { S.lock = 0; lastC = null; sopra(dt); return; }
  S.lock += dt; const c = held ? lastC : floatPose(now); R.view = c; light();
  R.M = matrix(c); let HV, ZV; if (haveV) { const vw = video.videoWidth, vh = video.videoHeight, s = Math.max(W / vw, Hh / vh), h = homography(c); HV = [h[0] - W / 2 * h[6], h[3] - Hh / 2 * h[6], h[6], h[1] - W / 2 * h[7], h[4] - Hh / 2 * h[7], h[7], h[2] - W / 2, h[5] - Hh / 2, 1]; ZV = [1 / (s * vw), 1 / (s * vh)]; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, vt[front]); }
  const wc = R.M[3] * .5 + R.M[7] * .7 + R.M[15], n0 = wc * .15, f0 = wc * 4;
  for (const [p, u] of [[P3, X3], [PS, U]]) { gl.useProgram(p); gl.uniformMatrix4fv(u.M, false, R.M); gl.uniform1i(u.s, 0); gl.uniform1i(u.m, 1); gl.uniform1i(u.r, 2); gl.uniform1f(u.vid, haveV && held ? 1 : 0); gl.uniformMatrix3fv(u.L, false, LM); gl.uniform3fv(u.O, LO); if (HV) { gl.uniformMatrix3fv(u.H, false, HV); gl.uniform2fv(u.Z, ZV); } if (u.D) { gl.uniform2f(u.D, (f0 + n0) / (f0 - n0), -2 * f0 * n0 / (f0 - n0)); gl.uniform3fv(u.E, occhio(R.M)); } }
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, vis); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); in3 = false; bind2(); scene(dt); sopra(dt);
}
// posizione di chi guarda, nello spazio dell'etichetta: serve ai riflessi
function occhio(m) { const r = (a, b) => [m[a] , m[a + 4], m[a + 8], -m[a + 12]], A_ = [r(0), r(1), r(3)]; for (let c = 0; c < 3; c++) { let p = c; for (let k = c; k < 3; k++) if (Math.abs(A_[k][c]) > Math.abs(A_[p][c])) p = k; [A_[c], A_[p]] = [A_[p], A_[c]]; for (let k = 0; k < 3; k++) if (k !== c) { const f = A_[k][c] / A_[c][c]; for (let z = c; z < 4; z++) A_[k][z] -= f * A_[c][z]; } } return A_.map((q, i) => q[3] / q[i]); }
function bind2() { gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); [[3, 0], [2, 12], [4, 20], [2, 36], [2, 44]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 52, o); });
}
addEventListener('pointerdown', (e) => {
  camera(); const first = sblocca(); if (schiaccia(e.clientX, e.clientY)) return;
  if (!R.M || !S.hero) return; const p = S.hero.map(([x, y, Z]) => { const m = R.M, X = x / 1000, Y = y / 1000, w = m[3] * X + m[7] * Y + m[11] * Z + m[15]; return [((m[0] * X + m[4] * Y + m[8] * Z + m[12]) / w + 1) / 2 * W, (1 - (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / w) / 2 * Hh]; });
  const hit = e.clientX > Math.min(p[0][0], p[1][0]) && e.clientX < Math.max(p[0][0], p[1][0]) && e.clientY > Math.min(p[0][1], p[1][1]) && e.clientY < Math.max(p[0][1], p[1][1]);
  if (first) { if (S.t > .95) riparti(); } else if (hit) { S.jump = S.t; pop(300, 1100, .3); say(TICKLE); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { zitto(); stream?.getTracks().forEach((x) => x.stop()); stream = video = null; haveV = busy = false; pose = null; lastT = -1; } else camera(); });

camera();   // la richiesta parte subito, senza pulsante
document.fonts?.load('84px Lilita').catch(() => {});
Promise.all([img('atlas.webp'), img('vista.webp'), fetch('solidi.bin').then((r) => r.arrayBuffer())]).then(([i, v, g]) => { const cut = MESH.nv * 12; mv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, mv); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(g, 0, cut), gl.STATIC_DRAW); mi = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(g, cut), gl.STATIC_DRAW); tex = texture(i, true); vis = texture(v, true); resize(); R.start = performance.now(); requestAnimationFrame(frame); });
img('target.webp').then((i) => {
  const c = document.createElement('canvas'), w = c.width = i.naturalWidth, h = c.height = i.naturalHeight, x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, w, h).data; ref = { d: d.slice(), w, h }; const src = document.getElementById('trk').textContent + `
const grey=(d,n)=>{const g=new Uint8Array(n);for(let i=0,p=0;i<n;i++,p+=4)g[i]=(d[p]*77+d[p+1]*150+d[p+2]*29)>>8;return g};let T;
onmessage=(e)=>{const m=e.data,d=new Uint8ClampedArray(m.d);if(!T){T=makeTracker(grey(d,m.w*m.h),m.w,m.h,m.mask);postMessage({ready:1});return}const t=performance.now(),r=T.process(grey(d,m.w*m.h),m.w,m.h);postMessage({c:r.H&&T.corners(r.H),w:m.w,h:m.h,ms:performance.now()-t})};`;
  worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); worker.onmessage = (e) => { if (e.data.ready) ready = true; else result(e.data); }; worker.postMessage({ d: d.buffer, w, h, mask: TRACK_MASK }, [d.buffer]);
});
