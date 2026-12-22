// Prototipo WebAR: MindAR riconosce il poster, three.js disegna la scena a strati.
import * as THREE from './vendor/three.module.min.js';

const BASE = new URL('.', import.meta.url).href;
const PAGE = document.getElementById('ar').dataset;   // data-mode="utente": solo pulsante e fotocamera
const USER = PAGE.mode === 'utente';
const CONFIG = {
  target: BASE + 'target.mind',
  lines: [
    'Ehi, ciao! Ero solo un disegno.',
    'Poi mi hai inquadrato, e adesso ti parlo.',
    'Al mio posto può esserci il tuo prodotto.',
    'Tocca il pulsante: c\'è un coupon di prova!',
  ],
  tickle: 'Ehi, mi fai il solletico!',
};
if (PAGE.lines) CONFIG.lines = JSON.parse(PAGE.lines);
// Riquadri degli strati nel poster (unità 1000 x 1414): x, y, larghezza, altezza
const BOX = {"sky":[0,0,1000,1414],"sun":[160,-10,680,680],"etna":[60,340,880,570],"town":[30,560,940,350],"van":[170,740,760,460],"crate":[410,640,480,130],"wheel":[226,1074,132,132],"cactusL":[-30,760,280,330],"cactusR":[790,1050,280,330],"sign":[310,1170,580,210],"body":[70,1050,260,310],"eopen":[130,1130,140,110],"eclosed":[130,1130,140,110],"m0":[160,1230,80,60],"m1":[160,1230,80,60],"m2":[160,1230,80,60],"armL":[50,1210,70,100],"armR":[280,1210,70,100],"lemon":[0,0,128,128],"puff":[0,0,128,128]};
const $ = (id) => document.getElementById(id);
const U = (x) => (x - 500) / 1000, V = (y) => (707 - y) / 1000;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const back = (t) => { t = clamp(t) - 1; return 1 + 2.7 * t ** 3 + 1.7 * t * t; };

let engine;            // modulo MindAR, caricato in anticipo
let stage, muted = false, session = 0;
const loadEngine = () => (engine ||= import('./vendor/mindar-controller.js').catch((e) => { engine = null; throw e; }));

/* ---------- audio ---------- */
let ac;
function unlockAudio() {
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch {}
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {}
}
function pop(from, to, dur = 0.18, type = 'triangle', vol = 0.18) {
  if (!ac || muted) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
}
function speak(text) {
  if (muted || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'it-IT'; u.pitch = 1.5; u.rate = 1.05;
    const v = speechSynthesis.getVoices().find((x) => x.lang?.replace('_', '-').startsWith('it'));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch {}
}
const hush = () => { try { speechSynthesis.cancel(); } catch {} };

/* ---------- scena ---------- */
async function buildScene() {
  const loader = new THREE.TextureLoader(), tex = {};
  await Promise.all(Object.keys(BOX).map(async (k) => {
    const t = await loader.loadAsync(`${BASE}img/${k}.webp`);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex[k] = t;
  }));
  const root = new THREE.Group(); root.matrixAutoUpdate = false; root.visible = false;
  let order = 0;
  const mat = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...o });
  const plane = (map, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat({ map })); m.renderOrder = order++; m.frustumCulled = false; return m; };
  // strato con il punto di ancoraggio (px,py) in coordinate poster
  const layer = (k, parent = root, px, py) => {
    const [x, y, w, h] = BOX[k], m = plane(tex[k], w / 1000, h / 1000);
    const cx = x + w / 2, cy = y + h / 2; px ??= cx; py ??= cy;
    m.geometry.translate((cx - px) / 1000, (py - cy) / 1000, 0);
    m.position.set(U(px), V(py), 0); parent.add(m); return m;
  };
  const sub = (k, g, gx, gy, px, py) => { const m = layer(k, g, px, py); m.position.x -= U(gx); m.position.y -= V(gy); return m; };

  layer('sky');
  const sun = layer('sun', root, 500, 330);
  const etna = layer('etna');
  const discs = (n) => { const m = new THREE.InstancedMesh(new THREE.CircleGeometry(0.5, 14), mat({ color: 0xffffff }), n); m.renderOrder = order++; m.frustumCulled = false; root.add(m); return m; };
  const lava = discs(44);
  const puffs = Array.from({ length: 12 }, () => { const m = plane(tex.puff, 0.13, 0.13); root.add(m); return m; });
  const town = layer('town');
  const cactusL = layer('cactusL', root, 108, 1080);
  const van = new THREE.Group(); root.add(van);
  layer('van', van); layer('crate', van);
  const wheels = [[292, 1140], [842, 1140]].map(([x, y]) => { const m = layer('wheel', van); m.position.set(U(x), V(y), 0); return m; });
  const exhaust = Array.from({ length: 4 }, () => { const m = plane(tex.puff, 0.05, 0.05); root.add(m); return m; });
  const cactusR = layer('cactusR', root, 930, 1370);
  const sign = layer('sign');
  const lemons = Array.from({ length: 7 }, (_, i) => { const m = plane(tex.lemon, 0.1, 0.1); m.userData = { d: i * 0.62, x: Math.sin(i * 2.4), s: 2.3 + (i % 3) * 0.3 }; root.add(m); return m; });
  // protagonista: il perno è ai piedi
  const HX = 200, HY = 1356, hero = new THREE.Group(); root.add(hero);
  const armL = sub('armL', hero, HX, HY, 106, 1224), armR = sub('armR', hero, HX, HY, 294, 1224);
  const body = sub('body', hero, HX, HY);
  const eO = sub('eopen', hero, HX, HY, 200, 1198), eC = sub('eclosed', hero, HX, HY);
  const mouths = ['m0', 'm1', 'm2'].map((k) => sub(k, hero, HX, HY));
  // fumetto
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 440;
  const bt = new THREE.CanvasTexture(cv); bt.colorSpace = THREE.SRGBColorSpace;
  const bubble = plane(bt, 0.66, 0.2836); bubble.geometry.translate(0.2, 0.15, 0); bubble.scale.setScalar(0.001); root.add(bubble);
  const confetti = discs(70); confetti.visible = false;
  const cols = ['#ffcf33', '#e5383b', '#2a9d5c', '#fff6df', '#8fb4ff'].map((c) => new THREE.Color(c));
  for (let i = 0; i < 70; i++) confetti.setColorAt(i, cols[i % 5]);
  for (let i = 0; i < 44; i++) lava.setColorAt(i, cols[i % 3 ? 1 : 0]);

  function write(text) {
    const c = cv.getContext('2d'); c.clearRect(0, 0, 1024, 440);
    c.lineWidth = 12; c.lineJoin = 'round'; c.strokeStyle = '#1a1230'; c.fillStyle = '#fff';
    c.beginPath(); c.roundRect ? c.roundRect(12, 12, 1000, 320, 60) : c.rect(12, 12, 1000, 320); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(150, 326); c.lineTo(120, 424); c.lineTo(260, 326); c.fill(); c.stroke();
    c.fillRect(156, 312, 98, 20);
    c.fillStyle = '#1a1230'; c.font = '84px Lilita, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const rows = ['']; for (const w of text.split(' ')) { const t = (rows.at(-1) + ' ' + w).trim(); if (c.measureText(t).width > 900) rows.push(w); else rows[rows.length - 1] = t; }
    if (rows.length > 2) c.font = '70px Lilita, Impact, sans-serif';
    rows.forEach((r, i) => c.fillText(r, 512, 176 + (i - (rows.length - 1) / 2) * 92));
    bt.needsUpdate = true;
  }

  const S = { t: 0, line: -1, until: 1.9, talking: false, say: 0, jump: -9, party: -9, done: false };
  const say = (text) => { write(text); speak(text); S.say = S.t; S.talking = true; S.until = S.t + 1.1 + text.length * 0.075; pop(420, 760, 0.12); };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), K = new THREE.Vector3();
  const put = (mesh, i, x, y, z, s) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q, K.set(s, s, 1)));

  function update(dt) {
    const w0 = S.t; S.t += dt; const t = S.t, k = back(t / 1.1), a = calm ? 0.25 : 1;
    if (w0 === 0) pop(110, 420, 0.5, 'sawtooth', 0.12);
    if (w0 < 1.3 && t >= 1.3) pop(300, 900, 0.25);
    // profondità: gli strati escono dal foglio
    sun.position.z = 0.02 * k; sun.rotation.z = t * 0.12 * a;
    etna.position.z = 0.05 * k; town.position.z = 0.1 * k; van.position.z = 0.17 * k;
    sign.position.z = 0.22 * k; cactusL.position.z = 0.2 * k; cactusR.position.z = 0.25 * k;
    cactusL.rotation.z = Math.sin(t * 1.7) * 0.03 * a; cactusR.rotation.z = Math.sin(t * 1.5 + 1) * 0.03 * a;
    etna.position.x = U(500) + (t < 1.6 ? Math.sin(t * 60) * 0.003 * a : 0);
    van.position.y = Math.abs(Math.sin(t * 9)) * 0.005 * a; van.position.x = Math.sin(t * 0.8) * 0.02 * k; van.rotation.z = Math.sin(t * 9) * 0.003 * a;
    wheels.forEach((m) => { m.rotation.z = -Math.sin(t * 0.8) * 0.6 * k; });
    // vulcano
    for (let i = 0; i < 44; i++) {
      const life = 1.5, q = ((t * 1.0 + i * 0.137) % life), vx = Math.sin(i * 12.9) * 0.22, vy = 0.42 + 0.2 * Math.abs(Math.sin(i * 7.7));
      put(lava, i, vx * q, V(384) + vy * q - 0.42 * q * q, 0.06 * k + q * 0.06, (0.012 + 0.012 * (i % 3) / 2) * (1 - q / life) * clamp(t * 2));
    }
    lava.instanceMatrix.needsUpdate = true;
    puffs.forEach((m, i) => { const q = ((t * 0.22 + i / 12) % 1); m.position.set(U(500) + Math.sin(i * 5) * 0.03 + q * 0.12, V(360) + q * 0.36, 0.055 * k + q * 0.05); m.scale.setScalar(Math.max(0.001, (0.4 + q * 1.1) * clamp((1 - q) * 4))); });
    exhaust.forEach((m, i) => { const q = ((t * 0.7 + i / 4) % 1); m.position.set(U(925) + van.position.x + q * 0.12, V(1110) + q * 0.05, 0.17 * k); m.scale.setScalar(Math.max(0.001, (0.4 + q) * clamp((1 - q) * 3))); });
    // limoni che saltano fuori dal cassone
    lemons.forEach((m) => { const d = m.userData, q = t - 2 - d.d; m.visible = q > 0; if (q <= 0) return; const p = (q % (d.s + 2.6)) / d.s; m.visible = p < 1; m.position.set(U(650) + d.x * 0.42 * p, V(700) + 1.7 * p - 2.1 * p * p, 0.18 + 0.4 * p); m.rotation.z = p * 7 * d.x; });
    // protagonista
    const wake = back((t - 1.3) / 0.6), up = t > 1.3, j = t - S.jump, hop = j < 0.6 ? Math.sin((j / 0.6) * Math.PI) : 0;
    const talk = S.talking && t - S.say < S.until - S.say - 0.7;
    hero.position.set(U(HX), V(HY) + hop * 0.12, (0.2 + (up ? 0.14 * wake : 0)) * k);
    const big = up ? 1 + 0.28 * wake : 1, sq = 1 + (talk ? Math.sin(t * 16) * 0.018 : Math.sin(t * 2.4) * 0.012) * a;
    hero.scale.set(big * (2 - sq), big * sq, 1);
    hero.rotation.z = Math.sin(t * 2.2) * 0.04 * a * (up ? 1 : 0);
    const blink = (t % 3.4) < 0.13; eO.visible = up && !blink; eC.visible = !up || blink;
    const f = talk ? [1, 2, 0, 1, 2][Math.floor(t * 9) % 5] : 0; mouths.forEach((m, i) => { m.visible = i === f; });
    armR.rotation.z = up ? (talk ? 1.9 + Math.sin(t * 9) * 0.35 * a : 0.25 + Math.sin(t * 2) * 0.1) : 0; armL.rotation.z = up ? -0.25 - Math.sin(t * 2.6) * 0.15 * a : 0;
    // battute
    if (t > S.until) {
      if (S.line + 1 < CONFIG.lines.length) { say(CONFIG.lines[++S.line]); if (S.line === CONFIG.lines.length - 1) $('cta').hidden = USER || !$('sheet').hidden; }
      else S.talking = false;
    }
    const bs = S.talking ? back((t - S.say) / 0.3) : Math.max(0, bubble.scale.x - dt * 5);
    bubble.scale.setScalar(Math.max(0.001, bs)); bubble.visible = bs > 0.01; bubble.position.set(U(285), V(1030) + hop * 0.1, 0.4 * k);
    const c = t - S.party; confetti.visible = c < 2.6;
    if (confetti.visible) { for (let i = 0; i < 70; i++) { const an = i * 2.4, sp = 0.4 + (i % 7) * 0.09; put(confetti, i, Math.cos(an) * sp * c, V(900) + (Math.sin(an) * sp + 0.7) * c - 0.75 * c * c, 0.4 + (i % 5) * 0.05, 0.022 * clamp(3 - c)); } confetti.instanceMatrix.needsUpdate = true; }
  }
  write(' ');
  return { root, body, update, tickle() { S.jump = S.t; pop(300, 1100, 0.3); if (S.t > 2 && S.line >= CONFIG.lines.length - 1) say(CONFIG.tickle); }, party() { S.party = S.t; pop(500, 1500, 0.35); }, state: S };
}

/* ---------- sessione ---------- */
const nextTick = (ms) => new Promise((r) => setTimeout(r, ms));
async function open(mode, file) {
  const id = ++session, live = () => id === session;
  $('err').hidden = true; if (!USER || navigator.userActivation?.isActive !== false) unlockAudio();
  $('intro').hidden = true; $('stage').hidden = false; $('load').hidden = false; $('hint').classList.remove('on');
  $('cta').hidden = true; $('sheet').hidden = true;
  const view = $('view'); view.replaceChildren();
  const S = stage = { stop: [], stream: null };
  try {
    let video;
    if (mode === 'ar') {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'NoCamera' });
      S.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (!live()) { S.stream.getTracks().forEach((t) => t.stop()); return; }
      video = document.createElement('video'); video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.srcObject = S.stream;
      view.append(video); await video.play();
    } else if (mode === 'photo') {
      // foto scattata con la fotocamera normale: stesso riconoscimento, su immagine ferma
      const im = new Image(); im.src = URL.createObjectURL(file); await im.decode();
      const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
      video = document.createElement('canvas'); video.width = Math.round(im.naturalWidth * k); video.height = Math.round(im.naturalHeight * k);
      video.getContext('2d').drawImage(im, 0, 0, video.width, video.height); URL.revokeObjectURL(im.src);
      video.className = 'photo'; view.append(video);
    }
    const tracked = mode !== 'demo';
    const [scene3, mod] = await Promise.all([buildScene(), tracked ? loadEngine() : null, document.fonts.load('84px Lilita')]);
    if (!live()) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); view.append(renderer.domElement);
    const scene = new THREE.Scene(); scene.add(scene3.root);
    const camera = new THREE.PerspectiveCamera(45, 1, 10, 100000);
    S.stop.push(() => { renderer.setAnimationLoop(null); renderer.dispose(); renderer.forceContextLoss(); });

    const { root } = scene3, proc = document.createElement('canvas'), pc = proc.getContext('2d', { alpha: false });
    const goal = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() }, cur = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
    let W, H, found = false, fresh = true, ctrl, post, gen = 0;
    const size = () => { W = view.clientWidth; H = view.clientHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); };
    // il riconoscimento lavora sulla stessa porzione di video visibile a schermo
    const grab = () => {
      const vw = video.videoWidth || video.width, vh = video.videoHeight || video.height; if (!vw) return;
      if (mode === 'photo') { const q = Math.min(W / vw, H / vh) * (proc.width / W); pc.drawImage(video, (proc.width - vw * q) / 2, (proc.height - vh * q) / 2, vw * q, vh * q); return; }
      const s = Math.max(W / vw, H / vh), sw = W / s, sh = H / s;
      pc.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, proc.width, proc.height);
    };
    const track = async () => {
      const g = ++gen; ctrl?.dispose(); ctrl = null; found = false; root.visible = false;
      size(); const f = (mode === 'photo' ? 1000 : 640) / Math.max(W, H); proc.width = Math.round((W * f) / 2) * 2; proc.height = Math.round((H * f) / 2) * 2; grab();
      const c = new mod.C({ inputWidth: proc.width, inputHeight: proc.height, maxTrack: 1, warmupTolerance: 3, missTolerance: 10, onUpdate: (d) => {
        if (d.type !== 'updateMatrix' || g !== gen || !live()) return;
        if (!d.worldMatrix) { found = false; root.visible = false; hush(); $('hint').classList.add('on'); return; }
        new THREE.Matrix4().fromArray(d.worldMatrix).multiply(post).decompose(goal.p, goal.q, goal.s);
        if (!found) { found = true; fresh = true; $('hint').classList.remove('on'); }
      } });
      const { dimensions: [[mw, mh]] } = await c.addImageTargets(CONFIG.target);
      if (g !== gen || !live()) { c.dispose(); return; }
      post = new THREE.Matrix4().compose(new THREE.Vector3(mw / 2, mh / 2, 0), new THREE.Quaternion(), new THREE.Vector3(mw, mw, mw));
      c.dummyRun(proc); c.processVideo(proc); ctrl = c;
      $('hint').classList.add('on');
    };
    if (tracked) { await nextTick(30); await track(); } else { size(); found = true; }
    if (!live()) return;
    S.stop.push(() => { gen++; ctrl?.dispose(); });
    if (mode === 'photo') { const w = setTimeout(() => { if (live() && !found) { quit(); fail('In questa foto non trovo il poster. Avvicinati, inquadralo intero e senza riflessi, poi riprova.'); } }, 12000); S.stop.push(() => clearTimeout(w)); }
    let timer; const onSize = () => { clearTimeout(timer); timer = setTimeout(() => { if (!live()) return; if (view.clientWidth === W && Math.abs(view.clientHeight - H) < 2) return; tracked ? track() : size(); }, 300); };
    addEventListener('resize', onSize); S.stop.push(() => removeEventListener('resize', onSize));

    let last = 0, spin = 0;
    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
      if (video) grab();
      if (!tracked) {
        spin += dt; const h = Math.max(1.414 * 1.18, 1.2 / camera.aspect) * 700, y = calm ? 0.25 : Math.sin(spin * 0.55) * 0.42;
        goal.p.set(0, 0, -h / (2 * Math.tan(Math.PI / 8))); goal.q.setFromEuler(new THREE.Euler(Math.sin(spin * 0.4) * 0.1 * !calm, y, 0)); goal.s.setScalar(700);
      }
      if (found) {
        const f = fresh || !tracked ? 1 : 1 - Math.exp(-dt * 22); fresh = false;
        cur.p.lerp(goal.p, f); cur.q.slerp(goal.q, f); cur.s.lerp(goal.s, f);
        root.matrix.compose(cur.p, cur.q, cur.s); root.matrixWorldNeedsUpdate = true; root.visible = true; scene3.update(dt);
      }
      renderer.render(scene, camera);
    });
    const ray = new THREE.Raycaster(), tap = (e) => { if (!root.visible) return; const b = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera); if (ray.intersectObject(scene3.body).length) scene3.tickle(); };
    renderer.domElement.addEventListener('pointerdown', tap);
    S.scene = scene3; $('load').hidden = true; window.__ar = { state: scene3.state, get found() { return found; }, root, camera, THREE };
    try { const l = await navigator.wakeLock?.request('screen'); S.stop.push(() => l?.release()); } catch {}
  } catch (e) {
    if (!live()) return;
    console.error(e); quit();
    fail(({
      NotAllowedError: 'La fotocamera è bloccata. Consentila per questo sito nelle impostazioni del browser, poi ricarica la pagina.',
      NotFoundError: 'Non trovo una fotocamera su questo dispositivo. Apri la pagina dal telefono.',
      NotReadableError: 'La fotocamera è occupata da un\'altra app. Chiudila e riprova.',
      NoCamera: 'Questo browser non dà accesso alla fotocamera. Apri la pagina in Chrome o Safari.',
    }[e?.name] || 'Non sono riuscito ad avviare la scena. Controlla la connessione e riprova.') + (USER ? '' : ` (${e?.name || 'errore'})`));
  }
}
function fail(text) { const b = $('err'); b.textContent = text; b.hidden = false; b.scrollIntoView({ block: 'nearest' }); }
function quit() {
  session++; hush();
  stage?.stop.splice(0).forEach((f) => { try { f(); } catch {} });
  stage?.stream?.getTracks().forEach((t) => t.stop()); stage = null;
  $('view').replaceChildren(); $('stage').hidden = true; $('intro').hidden = false;
}

$('go').onclick = () => open('ar');
$('shot').onclick = () => $('file').click();
$('file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) open('photo', f); };
$('demo').onclick = () => open('demo');
$('quit').onclick = quit;
$('mute').onclick = () => { muted = !muted; if (muted) hush(); $('mute').textContent = muted ? 'Audio spento' : 'Audio attivo'; $('mute').setAttribute('aria-pressed', muted); };
$('cta').onclick = () => { $('cta').hidden = true; $('sheet').hidden = false; stage?.scene?.party(); };
$('close').onclick = () => { $('sheet').hidden = true; $('cta').hidden = false; };
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
// Audio: se la scena parte da sola, si sblocca al primo tocco
addEventListener('pointerdown', () => { if (USER && !ac) unlockAudio(); });
if (USER) {
  loadEngine().catch(() => {}); fetch(CONFIG.target).catch(() => {}); for (const k in BOX) new Image().src = `${BASE}img/${k}.webp`;
  // permesso già dato in una visita precedente: la fotocamera si apre senza pulsante
  navigator.permissions?.query({ name: 'camera' }).then((p) => { if (p.state === 'granted' && !stage) open('ar'); }).catch(() => {});
} else if (matchMedia('(pointer:coarse)').matches) setTimeout(() => { loadEngine().catch(() => {}); fetch(CONFIG.target).catch(() => {}); }, 300);
