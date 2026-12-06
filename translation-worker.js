import { TranslatorRouter, browserCapabilities } from './translator-providers.js';
const C = globalThis.MangaFlowTranslation;
let sequence = 0, chain = Promise.resolve();
const pending = new Map();
const rpc = (operation, payload) => new Promise((resolve, reject) => { const rpcId = ++sequence; pending.set(rpcId, { resolve, reject }); postMessage({ rpcId, operation, payload }); });
const router = new TranslatorRouter(progress => postMessage({ progress }), rpc);
const cancelled = new Set(), live = new Set();
self.onmessage = ({ data: m }) => {
  if (m.rpcId) { const p = pending.get(m.rpcId); if (p) { pending.delete(m.rpcId); m.error ? p.reject(Error(m.error)) : p.resolve(m.result); } return; }
  // Kaydırılıp geçilen görselin işi: model yüklü kalır, kalan cümleler atlanır.
  if (m.op === 'cancel') { if (live.has(m.id)) cancelled.add(m.id); return; }
  live.add(m.id);
  chain = chain.catch(() => {}).then(async () => {
    try {
      if (m.op === 'capabilities') { postMessage({ id: m.id, result: await browserCapabilities() }); return; }
      if (m.op === 'describe') { postMessage({ id: m.id, result: await router.describe(m.options) }); return; }
      // Ön yükleme: seçilen motoru ilk balon gelmeden hazırlar (OPUS'ta ~30 sn model yüklemesi).
      if (m.op === 'warmup') { const d = await router.describe(m.options); if (d.engine.id === 'opus') await router.providers.opus.load(); postMessage({ id: m.id, result: d.engine.id }); return; }
      const request = m.request || { balloons: m.texts.map((text, i) => ({ id: String(i), text })), previous: [], glossary: {}, context: '' };
      const signal = { get aborted() { return cancelled.has(m.id); } };
      const result = await router.translate(request, m.options || {}, m.expected, signal);
      postMessage({ id: m.id, result: m.legacy ? result.translations : result });
    } catch (e) { postMessage({ id: m.id, error: 'Çeviri: ' + (e.message || String(e)) }); }
    finally { cancelled.delete(m.id); live.delete(m.id); }
  });
};
