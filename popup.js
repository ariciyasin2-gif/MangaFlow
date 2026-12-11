(function polyfill() {
  const relList = document.createElement("link").relList;
  if (relList && relList.supports && relList.supports("modulepreload")) {
    return;
  }
  for (const link of document.querySelectorAll('link[rel="modulepreload"]')) {
    processPreload(link);
  }
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type !== "childList") {
        continue;
      }
      for (const node of mutation.addedNodes) {
        if (node.tagName === "LINK" && node.rel === "modulepreload")
          processPreload(node);
      }
    }
  }).observe(document, { childList: true, subtree: true });
  function getFetchOpts(link) {
    const fetchOpts = {};
    if (link.integrity) fetchOpts.integrity = link.integrity;
    if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
    if (link.crossOrigin === "use-credentials")
      fetchOpts.credentials = "include";
    else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
    else fetchOpts.credentials = "same-origin";
    return fetchOpts;
  }
  function processPreload(link) {
    if (link.ep)
      return;
    link.ep = true;
    const fetchOpts = getFetchOpts(link);
    fetch(link.href, fetchOpts);
  }
})();
const DEFAULT_SETTINGS = {
  autoTranslate: true,
  showOriginal: false,
  fontScale: 1,
  profile: "balanced",
  readingDirection:'ltr',ocrEngine:'paddle',translationMode:'opus',ollamaEnabled:false,ollamaEndpoint:'http://127.0.0.1:11434',ollamaModel:'qwen2.5:1.5b',allowOpusFallback:false,claudeModel:'claude-haiku-5-5',glossary:{},storyContext:'',
  debugMock: false
};
const KEY = "mangaflow.settings";
function sanitizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS, ...raw ?? {} };
  s.fontScale = Math.min(1.6, Math.max(0.6, Number(s.fontScale) || 1));
  if (s.profile !== "fast" && s.profile !== "balanced") s.profile = "balanced";
  s.autoTranslate = !!s.autoTranslate;
  s.showOriginal = !!s.showOriginal;
  s.debugMock = !!s.debugMock;
  if (s.ocrEngine !== "paddle" && s.ocrEngine !== "tesseract") s.ocrEngine = DEFAULT_SETTINGS.ocrEngine;
  return {...s,...globalThis.MangaFlowTranslation.options(s)};
}
async function loadSettings() {
  const r = await chrome.storage.local.get(KEY);
  return sanitizeSettings(r[KEY]);
}
async function saveSettings(patch) {
  const next = sanitizeSettings({ ...await loadSettings(), ...patch });
  await chrome.storage.local.set({ [KEY]: next });
  return next;
}
const $ = (id) => document.getElementById(id);
let tabId;
let timer;let capabilities=null;
async function send(msg) {
  if (tabId === void 0) return { ok: false, error: "Sekme bulunamadı" };
  try {
    return await chrome.tabs.sendMessage(tabId, msg);
  } catch {
    return { ok: false, error: "Bu sayfada MangaFlow etkin değil" };
  }
}
function render(status) {
  $("badge").textContent = status ? "Açık" : "Kapalı";
  $("badge").classList.toggle("on", !!status);
  $("controls").hidden = !status;
  $("welcome").hidden = !!status;
  if (!status) return;
  const s = status.settings;
  renderTranslationSettings(s);
  $("auto").checked = s.autoTranslate;
  $("showOriginal").checked = s.showOriginal;
  if (document.activeElement !== $("fontScale")) { $("fontScale").value = String(s.fontScale); showFontScale(s.fontScale); }
  $("profile").value = s.profile;
  $("readingDirection").value = s.readingDirection || "ltr";
  $("ocrEngine").value = s.ocrEngine;
  renderProgress(status);
  $("status").textContent = `Görsel: ${status.total} · Kuyrukta: ${status.queued} · İşleniyor: ${status.running} · Tamamlanan: ${status.done} · Başarısız: ${status.failed}
OCR: ${status.ocrEngine}
Çeviri: ${status.translator}
${status.engineState||""}
Son kullanılan motor: ${status.lastEngine||"henüz yok"}
${(status.warnings||[]).join("\n")}`;
  $("status").style.whiteSpace = "pre-line";
  const ul = $("errors");
  ul.replaceChildren(
    ...status.errors.slice(-10).map((e) => {
      const li = document.createElement("li");
      li.textContent = `${new Date(e.time).toLocaleTimeString("tr-TR")} — ${e.message}`;
      return li;
    })
  );
}
function showFontScale(v) { $("fontScaleValue").textContent = "%" + Math.round(Number(v) * 100); }
const ENGINE_NAMES = { chrome: "Chrome çevirisi", claude: "Claude API", opus: "OPUS-MT", ollama: "Ollama / Qwen", webgpu: "WebGPU / Qwen" };
function chip(el, label, value) { const b = document.createElement("b"); b.textContent = value; el.replaceChildren(label + " · ", b); el.title = label + ": " + value; }
// Kart: sayılar, ilerleme çubuğu, motor çipleri ve uyarılar (ayrıntılı metin "Gelişmiş > Teknik durum"da kalır).
function renderProgress(status) {
  const total = status.total || 0, done = status.done || 0, busy = (status.queued || 0) + (status.running || 0);
  $("statDone").textContent = done; $("statQueued").textContent = status.queued || 0; $("statRunning").textContent = status.running || 0; $("statFailed").textContent = status.failed || 0;
  $("statFailed").classList.toggle("has", (status.failed || 0) > 0);
  $("progressBar").style.width = (total ? Math.round(100 * Math.min(1, (done + (status.failed || 0)) / total)) : 0) + "%";
  $("progressBar").parentElement.classList.toggle("busy", busy > 0);
  $("progressText").textContent = !total ? "Görsel bekleniyor" : busy ? `${done}/${total} görsel çevrildi` : `${done}/${total} görsel · hazır`;
  $("engineStateText").textContent = status.engineState || "";
  chip($("chipOcr"), "OCR", /PP-OCR|Paddle/i.test(status.ocrEngine || "") ? "PaddleOCR" : /Tesseract/i.test(status.ocrEngine || "") ? "Tesseract" : (status.ocrEngine || "—"));
  chip($("chipTr"), "Çeviri", ENGINE_NAMES[status.lastEngine] || ENGINE_NAMES[status.settings?.translationMode] || "—");
  const warnings = (status.warnings || []).filter(Boolean);
  $("warningsText").hidden = !warnings.length; $("warningsText").textContent = warnings.join("\n");
  const n = (status.errors || []).length; $("errorCount").hidden = !n; $("errorCount").textContent = String(n);
  lastErrors = status.errors || [];const missing = missingOrigins(lastErrors);
  $("grantNeeded").hidden = !missing.length;
  if (missing.length) $("grantNeededText").textContent = "Görseller " + missing.map((o) => new URL(o).host).join(", ") + " adresinden geliyor; okumak için izin gerekiyor.";
}
async function refresh() {
  const r = await send({ type: "getStatus" });
  render(r.ok ? r.status : null);
}
async function change(patch) {
  try {
  const next = await saveSettings(patch);
  const r = await send({ type: "settingsChanged", settings: next });
  render(r.ok ? r.status : null);
  }catch(e){$("errors").textContent=e.message;}
}
async function activate() {
  if (tabId === void 0) return;
  const tab=await chrome.tabs.get(tabId);const origin=new URL(tab.url).origin;const granted = await chrome.permissions.request({ origins: siteOrigins(tab.url) });
  if (!granted) {
    $("permNote").textContent = "İzin verilmedi. İzin olmadan başka alan adlarındaki görseller okunamayabilir.";
  }
  const r = await chrome.runtime.sendMessage({ type: "inject", tabId });
  if (!r?.ok) {
    $("permNote").textContent = `Etkinleştirilemedi: ${r?.error ?? "bilinmeyen hata"}`;
    return;
  }
  await new Promise((res) => setTimeout(res, 300));
  const s = await loadSettings();
  await send({ type: "settingsChanged", settings: s });
  await refresh();
}
// Görseller çoğu zaman aynı sitenin bir alt alan adından gelir (asurascans.com → cdn.asurascans.com): etkinleştirmede ikisine birden izin istenir.
function siteBase(host){const p=host.split('.');if(p.length<=2||/^\d+$/.test(p.at(-1))||host.includes(':'))return host;const two=['co','com','net','org','gov','edu','ac'].includes(p.at(-2))&&p.at(-1).length===2;return p.slice(two?-3:-2).join('.');}
function siteOrigins(url){const u=new URL(url),base=siteBase(u.hostname),out=[u.origin+'/*'];if(base.includes('.')&&!/^[\d.]+$/.test(base))out.push(`${u.protocol}//*.${base}/*`);return out;}
/** "Görsel alan adı için erişim izni gerekli: <köken>" hatalarından izin istenecek kökenler. */
const grantedOrigins=new Set();
function missingOrigins(errors){const out=new Set();for(const e of errors||[]){const m=/erişim izni gerekli: (https?:\/\/[^\s/]+)/.exec(e.message||'');if(m&&!grantedOrigins.has(m[1]))out.add(m[1]);}return [...out];}
async function grantMissing(){const origins=missingOrigins(lastErrors);if(!origins.length)return;
 const granted=await chrome.permissions.request({origins:origins.map(o=>o+'/*')}).catch(()=>false);
 if(!granted){$('grantNeededText').textContent='İzin verilmedi. Görseller bu sunucudan okunamaz.';return;}
 for(const o of origins)grantedOrigins.add(o);
 const r=await send({type:'translateNow'});render(r.ok?r.status:null);}
let lastErrors=[];
function renderTranslationSettings(s){
 $('translationMode').value=s.translationMode||'opus';$('ollamaEnabled').checked=s.ollamaEnabled;$('allowOpusFallback').checked=s.allowOpusFallback;
 const active=document.activeElement;for(const id of ['ollamaEndpoint','ollamaModel','storyContext'])if(active!==$(id))$(id).value=s[id]||DEFAULT_SETTINGS[id];
 if(active!==$('glossary'))$('glossary').value=Object.entries(s.glossary||{}).map(([a,b])=>a+' = '+b).join('\n');
 const ollamaOption=$('translationMode').querySelector('[value="ollama"]');
 ollamaOption.disabled=!s.ollamaEnabled;
 ollamaOption.textContent=s.ollamaEnabled?'Ollama / Qwen (yerel)':'Ollama / Qwen (kapalı)';
 $('translationMode').querySelector('[value="webgpu"]').disabled=!capabilities?.supported;
 $('testOllama').disabled=!s.ollamaEnabled;
 const usable=!['unsupported','unavailable'].includes(chromeState);
 $('translationMode').querySelector('[value="chrome"]').disabled=!usable&&s.translationMode!=='chrome';
 $('prepareChrome').disabled=!usable||preparing;$('prepareChrome').hidden=s.translationMode!=='chrome'||chromeState==='available';$('chromeNote').hidden=s.translationMode!=='chrome';$('claudeBox').hidden=s.translationMode!=='claude';if(document.activeElement!==$('claudeModel'))$('claudeModel').value=s.claudeModel||'claude-haiku-5-5';
}
// Chrome yerleşik çeviri: dil paketi indirmesini Chrome yalnızca kullanıcı tıklamasıyla başlatır; bu yüzden düğme açılır penceredir.
const chromeTranslator=globalThis.MangaFlowChrome?new globalThis.MangaFlowChrome.ChromeBuiltinTranslator(globalThis):null;let chromeState='checking',preparing=false;
const CHROME_NOTES={unsupported:'Bu tarayıcıda Chrome yerleşik çeviri (Translator API) yok. Chrome 138 veya daha yeni masaüstü Chrome gerekir; OPUS-MT kullanılır.',unavailable:'Chrome bu cihazda İngilizce→Türkçe yerleşik çeviriyi sunmuyor; OPUS-MT kullanılır.',downloadable:'Türkçe dil paketi henüz indirilmedi. “Chrome çevirisini hazırla” düğmesine tıklayın; indirme bitene kadar OPUS-MT kullanılır.',downloading:'Chrome Türkçe dil paketini indiriyor; bitene kadar OPUS-MT kullanılır.',available:'Chrome yerleşik çeviri hazır. Çeviri bu bilgisayarda yapılır; konuşma metni çeviri sunucusuna gönderilmez.'};
async function updateChromeStatus(){chromeState=chromeTranslator?await chromeTranslator.availability():'unsupported';if(!preparing)$('chromeNote').textContent=CHROME_NOTES[chromeState]||CHROME_NOTES.unavailable;renderTranslationSettings(await loadSettings());return chromeState;}
async function prepareChrome(){if(!chromeTranslator||preparing)return;preparing=true;$('prepareChrome').disabled=true;$('chromeNote').textContent='Chrome dil paketini hazırlıyor… İndirme sürerken bu pencereyi açık tutun.';
 try{const sample=await chromeTranslator.prepare(p=>{$('chromeNote').textContent='Türkçe dil paketi indiriliyor: %'+Math.round(Math.min(1,p)*100);});preparing=false;await change({translationMode:'chrome'});await updateChromeStatus();$('chromeNote').textContent='Chrome yerleşik çeviri hazır ve seçildi. Deneme: “Hello, my friend!” → “'+sample+'”. Yeni görseller bununla çevrilir.';}
 catch(e){preparing=false;await updateChromeStatus().catch(()=>{});$('chromeNote').textContent='Chrome çevirisi hazırlanamadı: '+(e.message||e)+' OPUS-MT kullanılmaya devam eder.';}}
async function updateCapabilities(){try{const r=await chrome.runtime.sendMessage({type:'engine',op:'capabilities'});capabilities=r.ok?r.result:{supported:false,reason:r.error};}catch(e){capabilities={supported:false,reason:e.message};}
 $('capabilityNote').textContent=capabilities.reason+(capabilities.supported?' Bu sürümün gerçek manga testinde Qwen çıktısı doğrulanamadı; çalışan sürüm olarak sunulmaz.':'');$('translationMode').querySelector('[value="webgpu"]').textContent=capabilities.supported?'Qwen / WebGPU (deneysel)':'Qwen / WebGPU (bu cihazda yok)';renderTranslationSettings(await loadSettings());}
// Ollama kapatılınca yalnızca Ollama modu OPUS'a döner; Chrome/OPUS seçimi korunur.
const CLAUDE_KEY='mangaflow.claudeKey',CLAUDE_ORIGIN='https://api.anthropic.com/*';
async function renderClaudeKey(){const key=(await chrome.storage.local.get(CLAUDE_KEY))[CLAUDE_KEY];$('claudeKey').value='';$('claudeKey').placeholder=key?'Kayıtlı: sk-ant-…'+key.slice(-4):'sk-ant-...';$('removeClaude').disabled=!key;return key;}
async function saveClaude(){const typed=$('claudeKey').value.trim();
  // İzin isteği tıklamanın hemen ardından yapılmalı (kullanıcı hareketi).
  const granted=await chrome.permissions.request({origins:[CLAUDE_ORIGIN]});if(!granted){$('claudeNote').textContent='Claude API için erişim izni verilmedi.';return;}
  if(typed&&!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(typed)){$('claudeNote').textContent='Bu bir Claude API anahtarına benzemiyor (sk-ant- ile başlamalı).';return;}
  if(typed)await chrome.storage.local.set({[CLAUDE_KEY]:typed});if(!await renderClaudeKey()){$('claudeNote').textContent='Önce API anahtarını yapıştırın.';return;}
  await change({translationMode:'claude',claudeModel:$('claudeModel').value});$('saveClaude').disabled=true;$('claudeNote').textContent='Claude sınanıyor…';
  try{const r=await chrome.runtime.sendMessage({type:'claudeProbe'});$('claudeNote').textContent=r.ok?'Claude hazır ('+r.result.model+'). Deneme: “I\'m all ears.” → “'+r.result.sample+'”. Yeni görseller Claude ile çevrilir.':r.error;}
  catch(e){$('claudeNote').textContent=e.message;}finally{$('saveClaude').disabled=false;}}
async function removeClaude(){await chrome.storage.local.remove(CLAUDE_KEY);await renderClaudeKey();await change({translationMode:'opus'});$('claudeNote').textContent='Anahtar silindi; OPUS-MT kullanılıyor.';}
async function modeWithoutOllama(){const m=(await loadSettings()).translationMode;return m==='ollama'?'opus':m;}
async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id;
  $("activate").addEventListener("click", () => void activate().catch(e=>{$("permNote").textContent=e.message;}));
  $("translateNow").addEventListener("click", async () => {
    const r = await send({ type: "translateNow" });
    render(r.ok ? r.status : null);
  });
  $("auto").addEventListener("change", (e) => void change({ autoTranslate: e.target.checked }));
  $("showOriginal").addEventListener("change", (e) => void change({ showOriginal: e.target.checked }));
  $("fontScale").addEventListener("input", (e) => showFontScale(e.target.value));
  $("fontScale").addEventListener("change", (e) => void change({ fontScale: Number(e.target.value) }));
  $("profile").addEventListener("change", (e) => void change({ profile: e.target.value }));
  $("readingDirection").addEventListener("change", (e) => void change({ readingDirection: e.target.value }));
  $("ocrEngine").addEventListener("change", (e) => void change({ ocrEngine: e.target.value }));
  $("clearCache").addEventListener("click", async () => {
    const r = await send({ type: "clearCache" });
    render(r.ok ? r.status : null);
  });
  $('deactivate').addEventListener('click',async()=>{await send({type:'deactivate'});await refresh();});
  $('grantImageOrigin').addEventListener('click',async()=>{try{const u=new URL($('imageOrigin').value);if(!['http:','https:'].includes(u.protocol))throw Error('HTTP veya HTTPS adresi girin');const granted=await chrome.permissions.request({origins:[u.origin+'/*']});$('errors').textContent=granted?'İzin verildi. Geçerli sayfayı çevir düğmesiyle yeniden deneyin.':'İzin verilmedi';}catch(e){$('errors').textContent=e.message;}});
  $('extensionOrigin').textContent='chrome-extension://'+chrome.runtime.id;
  $('translationMode').addEventListener('change',e=>void change({translationMode:e.target.value}));
  $('saveClaude').addEventListener('click',()=>void saveClaude());$('removeClaude').addEventListener('click',()=>void removeClaude());
  $('claudeModel').addEventListener('change',e=>void change({claudeModel:e.target.value}));void renderClaudeKey();
  $('allowOpusFallback').addEventListener('change',e=>void change({allowOpusFallback:e.target.checked}));
  $('ollamaEnabled').addEventListener('change',async e=>{try{if(e.target.checked){const current=globalThis.MangaFlowTranslation.options({ollamaEndpoint:$('ollamaEndpoint').value,ollamaModel:$('ollamaModel').value});const granted=await chrome.permissions.request({origins:[current.ollamaEndpoint+'/*']});if(!granted)throw Error('Yerel Ollama izni verilmedi.');await change({ollamaEndpoint:current.ollamaEndpoint,ollamaModel:current.ollamaModel,ollamaEnabled:true});}else await change({ollamaEnabled:false,translationMode:await modeWithoutOllama()});}catch(error){e.target.checked=false;$('ollamaNote').textContent=error.message;}});
  for(const id of ['ollamaEndpoint','ollamaModel'])$(id).addEventListener('change',async()=>{await change({[id]:$(id).value,ollamaEnabled:false,translationMode:await modeWithoutOllama()});$('ollamaNote').textContent='Ayar değişti. Bağlantıyı yeniden etkinleştirin.';});
  $('testOllama').addEventListener('click',async()=>{try{const r=await chrome.runtime.sendMessage({type:'ollamaProbe'});$('ollamaNote').textContent=r.ok?'Ollama hazır: '+r.result.model+' / '+r.result.version.slice(0,12):r.error;}catch(e){$('ollamaNote').textContent=e.message;}});
  $('saveTranslationContext').addEventListener('click',()=>void change({glossary:$('glossary').value,storyContext:$('storyContext').value}));
  $('prepareChrome').addEventListener('click',()=>void prepareChrome());
  $('grantNeededBtn').addEventListener('click',()=>void grantMissing());
  renderTranslationSettings(await loadSettings());void updateCapabilities();void updateChromeStatus().catch(()=>{});
  await refresh();
  let ticks=0;timer = window.setInterval(() => {void refresh();if(++ticks%3===0&&chromeState==='downloading'&&!preparing)void updateChromeStatus().catch(()=>{});}, 1e3);
  window.addEventListener("unload", () => timer && clearInterval(timer));
}
void init().catch(e=>{$('permNote').hidden=false;$('permNote').textContent=e.message;});


