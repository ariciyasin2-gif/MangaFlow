// PP-OCR (PaddleOCR) motoru: DBNet metin algılama (PP-OCRv6 tiny det) + CTC tanıma (en_PP-OCRv5 mobile rec), onnxruntime-web WASM.
// ocr-engine.js recognize() ile aynı sonuç biçimi: {width,height,lines:[{text,confidence(0-100),box:{x,y,w,h}}],ms}
// Çekirdek DOM'dan bağımsızdır (Node testleri aynı kodu çalıştırır); tarayıcı bağlantısı en alttadır.
export const PADDLE_DEFAULTS = { detMaxWidth: 640, tile: 1536, overlap: 160, thresh: 0.3, boxThresh: 0.6, unclip: 1.5, minSize: 3, recH: 48, recMaxW: 1600, batch: 8 };
export const PADDLE_MODELS = { det: 'models/PaddlePaddle/PP-OCRv6_tiny_det_onnx/inference.onnx', rec: 'models/PaddlePaddle/en_PP-OCRv5_mobile_rec_onnx/inference.onnx', recConfig: 'models/PaddlePaddle/en_PP-OCRv5_mobile_rec_onnx/inference.yml' };
const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];

/** inference.yml içindeki PostProcess.character_dict listesini okur (yalnızca düz ve tek tırnaklı YAML değerleri). */
export function parseCharacterDict(yml) {
  const lines = yml.split(/\r?\n/), start = lines.findIndex(l => /^\s*character_dict:\s*$/.test(l));
  if (start < 0) throw Error('PP-OCR sözlüğü bulunamadı');
  const dict = [];
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^\s*- (.*)$/); if (!m) break;
    let v = m[1];
    if (v.startsWith("'")) { if (!v.endsWith("'") || v.length < 2) throw Error('PP-OCR sözlüğü okunamadı'); v = v.slice(1, -1).replace(/''/g, "'"); }
    else if (v.startsWith('"')) throw Error('PP-OCR sözlüğünde desteklenmeyen değer');
    dict.push(v);
  }
  if (dict.length < 10) throw Error('PP-OCR sözlüğü eksik');
  return dict;
}
function pixels(makeCanvas, img, sx, sy, sw, sh, dw, dh, cw = dw, ch = dh) {
  const c = makeCanvas(cw, ch), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
  return x.getImageData(0, 0, cw, ch).data;
}
/** RGBA → CHW, BGR sırası, ImageNet normalizasyonu (Paddle algılama eğitimiyle aynı); doldurma satırları 0 (ortalama). */
function detTensor(rgba, w, h, vh) {
  const t = new Float32Array(3 * w * h), n = w * h;
  for (let i = 0; i < w * vh; i++) { const p = i * 4;
    t[i] = (rgba[p + 2] / 255 - MEAN[0]) / STD[0]; t[n + i] = (rgba[p + 1] / 255 - MEAN[1]) / STD[1]; t[2 * n + i] = (rgba[p] / 255 - MEAN[2]) / STD[2]; }
  return t;
}
/** DB son işleme: eşik → 8-komşu bağlı bileşenler → eksen hizalı kutu → ortalama olasılık → unclip genişletmesi. */
export function dbBoxes(prob, w, h, o = PADDLE_DEFAULTS) {
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (prob[i] > o.thresh) mask[i] = 1;
  const stack = new Int32Array(w * h), boxes = [];
  for (let s = 0; s < w * h; s++) {
    if (mask[s] !== 1) continue;
    let top = 0, x0 = w, y0 = h, x1 = -1, y1 = -1; stack[top++] = s; mask[s] = 2;
    while (top) {
      const i = stack[--top], x = i % w, y = (i - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; const j = yy * w + xx; if (mask[j] === 1) { mask[j] = 2; stack[top++] = j; } } }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (Math.min(bw, bh) < o.minSize) continue;
    let sum = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) sum += prob[y * w + x];
    const score = sum / (bw * bh);
    if (score < o.boxThresh) continue;
    const d = bw * bh * o.unclip / (2 * (bw + bh));
    boxes.push({ x: x0 - d, y: y0 - d, w: bw + 2 * d, h: bh + 2 * d, score });
  }
  return boxes;
}
/** CTC açgözlü çözüm: tekrarları birleştir, boş sınıfı (0) at; sözlükten sonraki son sınıf boşluk karakteridir. */
export function ctcDecode(data, T, C, dict) {
  let text = '', sum = 0, n = 0, prev = -1;
  for (let t = 0; t < T; t++) {
    let best = 0, bp = -Infinity; const o = t * C;
    for (let c = 0; c < C; c++) if (data[o + c] > bp) { bp = data[o + c]; best = c; }
    if (best !== 0 && best !== prev) { text += best - 1 < dict.length ? dict[best - 1] : ' '; sum += bp; n++; }
    prev = best;
  }
  return { text: text.replace(/\s+/g, ' ').trim(), confidence: n ? 100 * sum / n : 0 };
}
/** Aynı satırda kelime aralığıyla bölünmüş kutuları tek satıra birleştirir (content.js gruplaması satır bekler). */
export function mergeLines(lines) {
  const ls = [...lines].sort((a, b) => a.box.x - b.box.x);
  for (let changed = true; changed;) {
    changed = false;
    outer: for (let i = 0; i < ls.length; i++) for (let j = 0; j < ls.length; j++) {
      if (i === j) continue; const a = ls[i].box, b = ls[j].box;
      if (b.x < a.x) continue;
      const mh = Math.min(a.h, b.h), vo = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), gap = b.x - (a.x + a.w);
      if (vo < 0.6 * mh || Math.max(a.h, b.h) > 1.6 * mh || gap > mh || gap < -0.5 * mh) continue;
      const la = ls[i].text.length, lb = ls[j].text.length, x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
      ls[i] = { text: ls[i].text + ' ' + ls[j].text, confidence: (ls[i].confidence * la + ls[j].confidence * lb) / Math.max(1, la + lb), box: { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y } };
      ls.splice(j, 1); changed = true; break outer;
    }
  }
  return ls.sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x);
}
/** Tüm görsel: algılama (en fazla detMaxWidth genişlik, örtüşen dikey dilimler) → kırp → toplu tanıma → satır birleştirme. */
export async function recognizeImage(img, width, height, deps, opts = {}, signal) {
  const o = { ...PADDLE_DEFAULTS, ...opts }, { ort, det, rec, dict, makeCanvas } = deps;
  const check = () => { if (signal?.aborted) throw new DOMException('İptal edildi', 'AbortError'); };
  const t0 = performance.now();
  const dw = Math.max(32, Math.round(Math.min(width, o.detMaxWidth) / 32) * 32), s = dw / width, dh = Math.round(height * s), raw = [];
  for (let ty = 0; ty < dh; ty += o.tile - o.overlap) {
    const vh = Math.min(o.tile, dh - ty), th = Math.ceil(vh / 32) * 32;
    const rgba = pixels(makeCanvas, img, 0, ty / s, width, vh / s, dw, vh, dw, th);
    const out = await det.run({ [det.inputNames[0]]: new ort.Tensor('float32', detTensor(rgba, dw, th, vh), [1, 3, th, dw]) }); check();
    const ownTop = ty === 0 ? 0 : o.overlap / 2, ownBottom = ty + vh >= dh ? Infinity : vh - o.overlap / 2;
    for (const b of dbBoxes(out[det.outputNames[0]].data, dw, th, o)) { const cy = b.y + b.h / 2; if (cy >= ownTop && cy < ownBottom) raw.push({ x: b.x / s, y: (b.y + ty) / s, w: b.w / s, h: b.h / s }); }
    if (ty + vh >= dh) break;
  }
  const items = raw.map(b => { const x = Math.max(0, Math.floor(b.x)), y = Math.max(0, Math.floor(b.y)); return { x, y, w: Math.min(width, Math.ceil(b.x + b.w)) - x, h: Math.min(height, Math.ceil(b.y + b.h)) - y }; })
    .filter(b => b.w > 2 && b.h > 2).map(box => ({ box, rw: Math.max(8, Math.min(o.recMaxW, Math.ceil(o.recH * box.w / box.h))) })).sort((a, b) => a.rw - b.rw);
  const lines = [];
  for (let i = 0; i < items.length; i += o.batch) {
    const group = items.slice(i, i + o.batch), W = Math.max(...group.map(g => g.rw)), H = o.recH, n = W * H, t = new Float32Array(group.length * 3 * n);
    group.forEach((g, k) => {
      const rgba = pixels(makeCanvas, img, g.box.x, g.box.y, g.box.w, g.box.h, g.rw, H), base = k * 3 * n;
      for (let y = 0; y < H; y++) for (let x = 0; x < g.rw; x++) { const p = (y * g.rw + x) * 4, q = y * W + x;
        t[base + q] = rgba[p + 2] / 127.5 - 1; t[base + n + q] = rgba[p + 1] / 127.5 - 1; t[base + 2 * n + q] = rgba[p] / 127.5 - 1; }
    });
    const out = await rec.run({ [rec.inputNames[0]]: new ort.Tensor('float32', t, [group.length, 3, H, W]) }); check();
    const r = out[rec.outputNames[0]], [, T, C] = r.dims;
    group.forEach((g, k) => { const d = ctcDecode(r.data.subarray(k * T * C, (k + 1) * T * C), T, C, dict); if (d.text) lines.push({ ...d, box: g.box }); });
  }
  return { width, height, lines: mergeLines(lines), ms: performance.now() - t0 };
}

// --- Tarayıcı (offscreen belge) bağlantısı ---
let enginePromise;
function interrupted(p, signal) { return new Promise((resolve, reject) => { const abort = () => reject(new DOMException('İptal edildi', 'AbortError')); if (signal.aborted) return abort(); signal.addEventListener('abort', abort, { once: true }); Promise.resolve(p).then(resolve, reject).finally(() => signal.removeEventListener('abort', abort)); }); }
function loadEngine(onState) {
  return enginePromise ??= (async () => {
    onState('OCR: PP-OCR modelleri yükleniyor');
    const url = p => chrome.runtime.getURL(p);
    const ort = await import(url('vendor/ort.webgpu.min.mjs'));
    ort.env.wasm.wasmPaths = url('vendor/'); ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.logLevel = 'error';
    const so = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    const [det, rec, yml] = await Promise.all([ort.InferenceSession.create(url(PADDLE_MODELS.det), so), ort.InferenceSession.create(url(PADDLE_MODELS.rec), so), fetch(url(PADDLE_MODELS.recConfig)).then(r => r.text())]);
    onState('OCR: PP-OCR hazır');
    return { ort, det, rec, dict: parseCharacterDict(yml), makeCanvas: (w, h) => new OffscreenCanvas(w, h) };
  })().catch(e => { enginePromise = undefined; throw e; });
}
export async function warmupPaddle(onState) { await loadEngine(onState); }
export function cancelPaddle() { /* oturum durumsuz; zaman aşımında bir sonraki istek modeli yeniden kullanır */ }
export async function recognizePaddle(data, signal, onState) {
  const start = performance.now(), deps = await interrupted(loadEngine(onState), signal);
  const img = await createImageBitmap(await (await fetch(data)).blob());
  try {
    if (img.width > 8192 || img.width * img.height > 180000000) throw Error('Görsel güvenli bellek sınırını aşıyor');
    onState('OCR: PP-OCR metin okuyor');
    const r = await recognizeImage(img, img.width, img.height, deps, {}, signal);
    return { ...r, ms: performance.now() - start };
  } finally { img.close(); }
}
