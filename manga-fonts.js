(() => {
  if (globalThis.MangaFlowFonts) return;
  const catalog = [
    {name: 'Bangers', file: 'Bangers-Regular.woff2', slanted: true},
    {name: 'Kalam', file: 'Kalam-Regular.woff2', slanted: true},
    {name: 'Comic Relief', file: 'ComicRelief-Regular.woff2'},
    {name: 'Patrick Hand', file: 'PatrickHand-Regular.woff2'},
    {name: 'Bungee', file: 'Bungee-Regular.woff2'}
  ].map(font => Object.freeze({...font, family: 'MangaFlow ' + font.name}));
  Object.freeze(catalog);
  const installed = new Set();
  const pending = new Map();

  const find = name => catalog.find(font => font.name === name);

  function ensure(font) {
    if (!globalThis.document?.fonts || typeof FontFace !== 'function') return Promise.resolve(false);
    if (installed.has(font.name)) return Promise.resolve(true);
    if (!pending.has(font.name)) {
      const load = (async () => {
        const reply = await chrome.runtime.sendMessage({type: 'mangaFont', name: font.name});
        if (!reply?.ok) return false;
        // Baytlar eklenti kökeninden gelir. Sayfa CSP'sine veya harici bir font isteğine gerek kalmaz.
        const bytes = Uint8Array.from(atob(reply.result), char => char.charCodeAt(0));
        const face = await new FontFace(font.family, bytes).load();
        document.fonts.add(face);
        installed.add(font.name);
        return true;
      })().catch(() => false).finally(() => pending.delete(font.name));
      pending.set(font.name, load);
    }
    return pending.get(font.name);
  }

  async function candidates() {
    await Promise.all(catalog.map(ensure));
    return catalog.filter(font => installed.has(font.name));
  }

  globalThis.MangaFlowFonts = Object.freeze({catalog, find, ensure, candidates, isLoaded: font => installed.has(font.name)});
})();
