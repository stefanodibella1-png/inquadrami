// Worker: riconosce la figura toccata (modello SlimSAM, gira sul computer di chi usa lo Studio: l'immagine non viene inviata).
import { SamModel, AutoProcessor, RawImage, Tensor, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5';
env.allowLocalModels = true; env.localModelPath = new URL('modelli/', self.location.href).href; /* prima dal nostro sito, poi da Hugging Face */ const id = 'Xenova/slimsam-77-uniform'; let m, p, inp, emb, rid = 0;
const pronto = (async () => { m = await SamModel.from_pretrained(id, { dtype: 'q8' }); p = await AutoProcessor.from_pretrained(id); postMessage({ k: 'modello' }); })().catch((e) => { postMessage({ k: 'errore', t: String(e.message || e) }); throw e; });
let coda = Promise.resolve(); onmessage = (e) => { coda = coda.then(() => fai(e.data)).catch((x) => postMessage({ k: 'errore', n: e.data.n, t: String(x.message || x) })); };
async function fai(d) {
  await pronto;
  if (d.k === 'img') { emb = null; const im = new RawImage(new Uint8ClampedArray(d.d), d.w, d.h, 4).rgb(); inp = await p(im); emb = await m.get_image_embeddings(inp); rid = d.id; postMessage({ k: 'pronta', id: d.id }); return; }
  if (d.k === 'tocco') {
    const s = inp.reshaped_input_sizes[0], o = inp.original_sizes[0], r = await m({ ...emb, input_points: new Tensor('float32', [d.x / o[1] * s[1], d.y / o[0] * s[0]], [1, 1, 1, 2]), input_labels: new Tensor('int64', [1n], [1, 1, 1]) });
    const M = (await p.post_process_masks(r.pred_masks, inp.original_sizes, inp.reshaped_input_sizes))[0], [, , h, w] = M.dims, voti = [...r.iou_scores.data], ma = [0, 1, 2].map((k) => componente(M.data, k * w * h, w, h, d.x | 0, d.y | 0)); postMessage({ k: 'maschere', n: d.n, w, h, ma, voti }, ma.map((a) => a.m.buffer));
  }
}
// tiene solo il pezzo toccato e chiude i forellini
function componente(D, off, w, h, x, y) {
  const m = new Uint8Array(w * h), st = []; let a = 0, s = -1; for (let r = 0; r < 14 && s < 0; r++) for (let j = -r; j <= r && s < 0; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h && D[off + Y * w + X]) { s = Y * w + X; break; } } if (s < 0) return { m, a: 0 };
  st.push(s); m[s] = 1; while (st.length) { const k = st.pop(), X = k % w; a++; for (const n of [X && k - 1, X < w - 1 && k + 1, k - w, k + w]) if (n > 0 && n < w * h && !m[n] && D[off + n]) { m[n] = 1; st.push(n); } }
  const vis = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (!m[i] && !vis[i]) { const q = [i], tut = []; let bordo = false; vis[i] = 1; while (q.length) { const k = q.pop(), X = k % w, Y = k / w | 0; tut.push(k); if (!X || !Y || X === w - 1 || Y === h - 1) bordo = true; for (const n of [X && k - 1, X < w - 1 && k + 1, k - w, k + w]) if (n > 0 && n < w * h && !m[n] && !vis[n]) { vis[n] = 1; q.push(n); } } if (!bordo && tut.length < a * .02) for (const k of tut) m[k] = 1; }
  return { m, a };
}
