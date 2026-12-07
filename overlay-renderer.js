(function(){
  function countLines(text, maxChars) {
    if (maxChars < 1) return Infinity;
    let lines = 1;
    let cur = 0;
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const len = word.length;
      if (len > maxChars) {
        if (cur > 0) lines++;
        lines += Math.ceil(len / maxChars) - 1;
        cur = len % maxChars || maxChars;
        continue;
      }
      if (cur === 0) cur = len;
      else if (cur + 1 + len <= maxChars) cur += 1 + len;
      else {
        lines++;
        cur = len;
      }
    }
    return lines;
  }
  // Metin gerçek yazı tipiyle ölçülür (karakter sayısı tahmini kalın harflerde taşıyor, "efendim..!" gibi kelimeler bölünüyordu).
  let measureCtx;
  function measurer(size, weight = 700) {
    measureCtx ??= (typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas")).getContext("2d");
    if (!measureCtx) return null;
    measureCtx.font = `${weight} ${size}px ${FONT}`;
    return (t) => measureCtx.measureText(t).width;
  }
  /** Kelimeleri genişliğe göre satırlara böler; tek başına sığmayan kelime varsa Infinity döner (o boyut kullanılmaz). */
  function measuredLines(text, width, measure) {
    let lines = 1, cur = 0; const space = measure(" ");
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const w = measure(word);
      if (w > width) return Infinity;
      if (!cur) cur = w; else if (cur + space + w <= width) cur += space + w; else { lines++; cur = w; }
    }
    return lines;
  }
  function fitFontSize(boxW, boxH, text, minPx = 8, maxPx = 28, scale = 1) {
    const lo = Math.max(4, Math.round(minPx * scale));
    const hi = Math.max(lo, Math.round(maxPx * scale));
    for (let size = hi; size >= lo; size--) {
      const measure = measurer(size);
      const lines = measure ? measuredLines(text, boxW, measure) : countLines(text, Math.floor(boxW / (size * 0.56)));
      if (lines * size * 1.15 <= boxH) return size;
    }
    return lo;
  }
  /** sRGB bileşeninden (0–255) göreli parlaklık (WCAG). */
  function channel(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
  function luminance(r, g, b) { return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b); }
  function contrast(a, b) { return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
  /**
   * Balon kutusunun altındaki RGBA pikselleri (Uint8ClampedArray benzeri) için arka plan/metin rengi seçer.
   * Yazı pikselleri azınlıkta olduğundan parlaklık ortancası zemini temsil eder; zemin rengi ortancanın
   * tarafındaki piksellerin ortalamasıdır. Metin rengi, zeminle daha yüksek kontrast veren siyah ya da beyazdır.
   */
  function balloonColors(px) {
    const n = Math.floor((px?.length ?? 0) / 4);
    if (!n) return null;
    const lum = new Float32Array(n);
    for (let i = 0; i < n; i++) lum[i] = luminance(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    const sorted = Float32Array.from(lum).sort();
    const median = sorted[n >> 1], dark = median < 0.18;
    let r = 0, g = 0, b = 0, k = 0;
    for (let i = 0; i < n; i++) {
      // Zemin tarafındaki pikseller: açık zeminde ortancadan çok koyu olmayanlar, koyu zeminde çok açık olmayanlar.
      if (dark ? lum[i] <= median * 2 + 0.02 : lum[i] >= median * 0.6) { r += px[i * 4]; g += px[i * 4 + 1]; b += px[i * 4 + 2]; k++; }
    }
    if (!k) return null;
    r = Math.round(r / k); g = Math.round(g / k); b = Math.round(b / k);
    const L = luminance(r, g, b), fg = contrast(L, 0) >= contrast(L, 1) ? "#111111" : "#ffffff";
    const hex = v => v.toString(16).padStart(2, "0");
    return { bg: `#${hex(r)}${hex(g)}${hex(b)}`, fg, dark: fg === "#ffffff", luminance: L };
  }
  const HOST_ID = "mangaflow-root";
  /** Sitenin "!important" kuralları (div kenarlığı, boşluk, boyut sınırı) kutuları bozmasın: satır içi !important onları yener. */
  function guard(node) {
    for (const [k, v] of [["border", "0"], ["margin", "0"], ["min-width", "0"], ["min-height", "0"], ["max-width", "none"], ["max-height", "none"], ["float", "none"], ["transform", "none"], ["filter", "none"]]) node.style.setProperty(k, v, "important");
  }
  /** Neredeyse beyaz/siyah zemini (JPEG gürültüsü) tam beyaz/siyaha yuvarlar; yoksa yumuşak kenarda soluk bir kare seçilir. */
  function snap(bg) {
    const m = /^#([0-9a-f]{6})$/i.exec(bg || "#ffffff");
    if (!m) return bg;
    const v = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
    if (v.every((c) => c >= 240)) return "#ffffff";
    if (v.every((c) => c <= 16)) return "#000000";
    return bg;
  }
  // Türkçe karakterleri tam destekleyen, okunaklı sistem yazı tipleri (Windows: Segoe UI, macOS: SF, Linux/Android: Roboto/Noto).
  const FONT = '"Segoe UI Variable Display","Segoe UI",-apple-system,BlinkMacSystemFont,Roboto,"Noto Sans","Helvetica Neue",Arial,sans-serif';
  const REDUCED_MOTION = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  class OverlayRenderer {
    host;
    layers = /* @__PURE__ */ new Map();
    ro;
    raf = 0;
    showOriginal = false;
    fontScale = 1;
    onWindow = () => this.schedule();
    constructor() {
      this.host = document.createElement("div");
      this.host.id = HOST_ID;
      Object.assign(this.host.style, { position: "absolute", top: "0", left: "0", width: "0", height: "0", zIndex: "2147483000", pointerEvents: "none" });
      document.documentElement.appendChild(this.host);
      this.ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => this.schedule()) : void 0;
      window.addEventListener("resize", this.onWindow, { passive: true });
      window.addEventListener("scroll", this.onWindow, { passive: true });
      window.visualViewport?.addEventListener("resize", this.onWindow);
    }
    get layerCount() {
      return this.layers.size;
    }
    has(img) {
      return this.layers.has(img);
    }
    setShowOriginal(v) {
      this.showOriginal = v;
      this.host.style.display = v ? "none" : "";if(!v)this.schedule();
    }
    setFontScale(s) {
      this.fontScale = s;
      for (const l of this.layers.values()) l.lastW = -1;
      this.schedule();
    }
    /** Çevirisi henüz gelmemiş (tr boş) balonlar çizilmez; aşamalı gösterimde aynı görsel çeviriler geldikçe yeniden çizilir. */
    render(img, bubbles) {
      // Yeni çeviri gelince kullanıcının düzeltmesi korunur; düzenleme sürüyorsa yeni çeviri düzenleme bitince çizilir.
      const old = this.layers.get(img), known = new Set(old?.bubbles.map((b) => b.id));
      if (old?.spans.some((d) => d.dataset.editing)) { old.next = bubbles; return; }
      const edits = new Map((old?.bubbles || []).filter((b) => b.edited).map((b) => [b.id, b.tr]));
      if (edits.size) bubbles = bubbles.map((b) => edits.has(b.id) ? { ...b, tr: edits.get(b.id), edited: true, issue: null } : b);
      this.remove(img);
      bubbles = bubbles.filter((b) => typeof b.tr === "string" && b.tr);
      if (bubbles.length === 0 || !img.isConnected) return;
      const el = document.createElement("div");
      el.style.all = "initial";
      guard(el);
      el.style.position = "absolute";
      el.style.overflow = "hidden";
      const spans = bubbles.map((b) => {
        const d = document.createElement("div");
        d.style.all = "initial";   // Sitenin CSS'i (div kuralları, yazı tipi, kenarlık) kutuları bozmasın.
        Object.assign(d.style, {
          position: "absolute",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          padding: "3px 6px",
          background: snap(b.bg),
          color: b.fg ?? "#111111",
          fontFamily: FONT,
          fontWeight: "700",
          lineHeight: "1.15",
          letterSpacing: "0.005em",
          overflow: "hidden",
          pointerEvents: "auto",
          cursor: "text",
          transition: "box-shadow .15s ease"
        });
        guard(d);
        d.lang = "tr";
        d.title = b.text + " (çift tıklayarak düzelt)";
        const t = document.createElement("span");
        t.style.all = "initial";
        Object.assign(t.style, { display: "block", font: "inherit", color: "inherit", lineHeight: "inherit", letterSpacing: "inherit", textAlign: "center", overflowWrap: "break-word", hyphens: "manual", textWrap: "balance", outline: "none", whiteSpace: "pre-wrap" });
        t.textContent = b.tr;
        d.appendChild(t);
        // Düşük güvenli OCR veya şüpheli çeviri (sayı/ad farklı): kesikli çerçeve yerine köşede küçük turuncu nokta.
        if (b.confidence < 65 || b.issue) { const dot = document.createElement("span"); dot.style.all = "initial"; Object.assign(dot.style, { position: "absolute", top: "3px", right: "3px", width: "6px", height: "6px", borderRadius: "50%", background: "#f59e0b", boxShadow: "0 0 0 1.5px " + snap(b.bg) }); dot.title = b.issue ? "Çeviriyi kontrol edin: " + b.issue : "OCR emin değil; metin hatalı olabilir"; d.appendChild(dot); }
        d.addEventListener("mouseenter", () => { if (!d.dataset.editing) d.style.boxShadow = d.dataset.glow + ", 0 0 0 2px #8b5cf6aa"; });
        d.addEventListener("mouseleave", () => { if (!d.dataset.editing) d.style.boxShadow = d.dataset.glow; });
        d.addEventListener("dblclick", (e) => { e.preventDefault(); e.stopPropagation(); this.edit(d, t, b); });
        el.appendChild(d);
        // Yumuşak belirme (yalnızca saydamlık: konum/boyut değişmez).
        if (!REDUCED_MOTION && d.animate && !known.has(b.id)) d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
        return d;
      });
      this.host.appendChild(el);
      const layer = { img, el, bubbles, spans, lastW: -1, lastH: -1 };
      this.layers.set(img, layer);
      this.ro?.observe(img);
      this.position(layer);
    }
    /** Kutunun içinde düzenleme: Enter kaydeder, Esc vazgeçer, Shift+Enter yeni satır. Tuşlar siteye (sayfa kısayolları) gitmez. */
    edit(d, t, b) {
      if (d.dataset.editing) return;
      const before = t.textContent;
      d.dataset.editing = "1";
      d.style.boxShadow = d.dataset.glow + ", 0 0 0 2px #8b5cf6";
      t.contentEditable = "plaintext-only";
      t.focus();
      getSelection()?.selectAllChildren(t);
      const stop = (e) => e.stopPropagation();
      const finish = (save) => {
        t.removeEventListener("keydown", key, true); t.removeEventListener("blur", blur);
        for (const k of ["keyup", "keypress", "input"]) t.removeEventListener(k, stop, true);
        t.contentEditable = "false"; delete d.dataset.editing; d.style.boxShadow = d.dataset.glow;
        const text = t.textContent.trim();
        if (save && text) { if (text !== before) b.edited = true; b.tr = text; t.textContent = text; } else t.textContent = before;
        const l = [...this.layers.values()].find((x) => x.el === d.parentElement);
        if (l?.next) { const next = l.next; l.next = null; this.render(l.img, next); }
        else if (l) { l.lastW = -1; this.position(l); }
      };
      const key = (e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); finish(false); } else if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); finish(true); } };
      const blur = () => finish(true);
      t.addEventListener("keydown", key, true); t.addEventListener("blur", blur);
      for (const k of ["keyup", "keypress", "input"]) t.addEventListener(k, stop, true);
    }
    remove(img) {
      const l = this.layers.get(img);
      if (!l) return;
      l.el.remove();
      this.layers.delete(img);
      this.ro?.unobserve(img);
    }
    clear() {
      for (const img of [...this.layers.keys()]) this.remove(img);
    }
    destroy() {
      this.clear();
      cancelAnimationFrame(this.raf);
      this.ro?.disconnect();
      window.removeEventListener("resize", this.onWindow);
      window.removeEventListener("scroll", this.onWindow);
      window.visualViewport?.removeEventListener("resize", this.onWindow);
      this.host.remove();
    }
    schedule() {
      if (this.raf) return;
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        if (this.showOriginal) return;
        const vh = window.innerHeight;
        for (const [img, l] of [...this.layers]) {
          if (!img.isConnected) {
            this.remove(img);
            continue;
          }
          const r = img.getBoundingClientRect();
          if (r.bottom < -vh || r.top > vh * 2) continue;
          this.position(l);
        }
      });
    }
    position(l) {
      const r = l.img.getBoundingClientRect();
      let W=r.width,H=r.height;let ox=0,oy=0;const cs=getComputedStyle(l.img);const nw=l.img.naturalWidth,nh=l.img.naturalHeight;
      if(['contain','cover','scale-down','none'].includes(cs.objectFit)){let scale=cs.objectFit==='cover'?Math.max(W/nw,H/nh):Math.min(W/nw,H/nh);if(cs.objectFit==='none')scale=1;if(cs.objectFit==='scale-down')scale=Math.min(1,scale);W=nw*scale;H=nh*scale;const pos=cs.objectPosition.split(' ');const frac=v=>v?.endsWith('%')?parseFloat(v)/100:0.5;ox=(r.width-W)*frac(pos[0]);oy=(r.height-H)*frac(pos[1]);}

      l.el.style.left = `${r.left + window.scrollX}px`;
      l.el.style.top = `${r.top + window.scrollY}px`;
      if (W === l.lastW && H === l.lastH) return;
      l.lastW = W;
      l.lastH = H;
      l.el.style.width = `${r.width}px`;
      l.el.style.height = `${r.height}px`;
      l.bubbles.forEach((b, i) => {
        const d = l.spans[i];
        if (!d) return;
        const padX = b.box.w * W * 0.06;
        const padY = b.box.h * H * 0.12;
        const w = b.box.w * W + padX * 2;
        const h = b.box.h * H + padY * 2;
        d.style.left = `${ox + b.box.x * W - padX}px`;
        d.style.top = `${oy + b.box.y * H - padY}px`;
        d.style.width = `${w}px`;
        d.style.height = `${h}px`;
        const size = fitFontSize(w - 12, h - 6, b.tr, 8, 40, this.fontScale), bg = snap(b.bg);
        d.style.fontSize = `${size}px`;
        // Balon gibi yuvarlak köşe ve kendi renginde yumuşak kenar: kutu balonun içine karışır, sert dikdörtgen görünmez.
        d.style.borderRadius = `${Math.round(Math.min(18, Math.min(w, h) * 0.3))}px`;
        const f = Math.round(Math.max(2, Math.min(10, Math.min(w, h) * 0.12)));
        d.dataset.glow = `0 0 ${f}px ${Math.ceil(f / 2)}px ${bg}`;
        if (!d.dataset.editing) d.style.boxShadow = d.dataset.glow;
        d.style.textShadow = `0 0 2px ${bg}, 0 0 1px ${bg}`;
      });
    }
  }

 globalThis.MangaFlowOverlay={OverlayRenderer,HOST_ID,balloonColors,luminance};
})();
