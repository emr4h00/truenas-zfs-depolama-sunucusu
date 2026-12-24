// ④ ARC (Megiddo & Modha, 2003) ile LRU'nun canlı karşılaştırması
"use strict";
(() => {
  const C = 64, PENCERE = 400;

  class LRU {
    constructor(c) { this.c = c; this.m = new Map(); }
    istek(x) {
      if (this.m.has(x)) { this.m.delete(x); this.m.set(x, 1); return true; }
      if (this.m.size >= this.c) this.m.delete(this.m.keys().next().value);
      this.m.set(x, 1); return false;
    }
    icerik() { return [...this.m.keys()].map((k) => ({ k, l: "L" })); }
  }

  class ARC {
    constructor(c) { this.c = c; this.p = 0; this.T1 = new Map(); this.T2 = new Map(); this.B1 = new Map(); this.B2 = new Map(); }
    static lru(m) { const k = m.keys().next().value; m.delete(k); return k; }
    replace(x) {
      if (this.T1.size && ((this.B2.has(x) && this.T1.size === Math.floor(this.p)) || this.T1.size > this.p)) this.B1.set(ARC.lru(this.T1), 1);
      else this.B2.set(ARC.lru(this.T2), 1);
    }
    istek(x) {
      const c = this.c;
      if (this.T1.has(x)) { this.T1.delete(x); this.T2.set(x, 1); return true; }
      if (this.T2.has(x)) { this.T2.delete(x); this.T2.set(x, 1); return true; }
      if (this.B1.has(x)) {
        this.p = Math.min(c, this.p + Math.max(this.B2.size / this.B1.size, 1));
        this.replace(x); this.B1.delete(x); this.T2.set(x, 1); return false;
      }
      if (this.B2.has(x)) {
        this.p = Math.max(0, this.p - Math.max(this.B1.size / this.B2.size, 1));
        this.replace(x); this.B2.delete(x); this.T2.set(x, 1); return false;
      }
      const L1 = this.T1.size + this.B1.size;
      if (L1 === c) {
        if (this.T1.size < c) { ARC.lru(this.B1); this.replace(x); } else ARC.lru(this.T1);
      } else if (L1 < c) {
        const top = L1 + this.T2.size + this.B2.size;
        if (top >= c) { if (top === 2 * c) ARC.lru(this.B2); this.replace(x); }
      }
      this.T1.set(x, 1); return false;
    }
    icerik() { return [...[...this.T1.keys()].map((k) => ({ k, l: "T1" })), ...[...this.T2.keys()].map((k) => ({ k, l: "T2" }))]; }
  }

  // İş yükü üreteçleri — sayfa no ≥ 100000 ise "tek seferlik tarama" sayfasıdır
  function zipfOrnekleyici(n, alfa) {
    const w = Array.from({ length: n }, (_, i) => 1 / Math.pow(i + 1, alfa));
    const top = w.reduce((a, b) => a + b); let s = 0; const cum = w.map((x) => (s += x / top));
    return () => { const r = Math.random(); let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; cum[m] < r ? (lo = m + 1) : (hi = m); } return lo; };
  }
  function* tarama() { const z = zipfOrnekleyici(48, 0.5); let t = 100000; for (;;) { for (let i = 0; i < 160; i++) yield z(); for (let i = 0; i < 160; i++) yield t++; } }
  function* zipf() { const z = zipfOrnekleyici(1500, 0.9); for (;;) yield z(); }
  function* faz() { let f = 0; for (;;) { for (let i = 0; i < 2500; i++) yield f * 1000 + Math.floor(Math.random() * 56); f++; } }
  const URETEC = { tarama, zipf, faz };

  let lru, arc, gen, sayac, pencere, seri, calisiyor = false, raf;

  function sifirla() {
    lru = new LRU(C); arc = new ARC(C); gen = URETEC[$("arc-yuk").value]();
    sayac = 0; pencere = { lru: [], arc: [] }; seri = { lru: [], arc: [] };
    ciz();
  }

  function adim() {
    const k = +$("arc-hiz").value;
    for (let i = 0; i < k; i++) {
      const x = gen.next().value;
      pencere.lru.push(lru.istek(x)); pencere.arc.push(arc.istek(x));
      if (pencere.lru.length > PENCERE) { pencere.lru.shift(); pencere.arc.shift(); }
      sayac++;
      if (sayac % 20 === 0) {
        seri.lru.push(oran(pencere.lru)); seri.arc.push(oran(pencere.arc));
        if (seri.lru.length > 300) { seri.lru.shift(); seri.arc.shift(); }
      }
    }
    ciz();
    if (calisiyor) raf = requestAnimationFrame(adim);
  }
  const oran = (a) => a.length ? a.filter(Boolean).length / a.length : 0;

  const renkler = () => ({ mavi: temaRengi("--s-mavi"), turkuaz: temaRengi("--s-turkuaz"), bakir: temaRengi("--s-bakir"), gri: temaRengi("--s-gri"), dolgu: temaRengi("--yuzey3"), soluk: temaRengi("--soluk"), ic: temaRengi("--y-mavi"), cizgi: temaRengi("--cizgi") });

  function izgara(id, icerik) {
    const R = renkler(), cv = $(id), g = cv.getContext("2d"), W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    const sut = 8, sat = 8, pad = 10, gw = (W - 2 * pad) / sut, gh = (H - 2 * pad) / sat;
    icerik.forEach((o, i) => {
      const x = pad + (i % sut) * gw, y = pad + Math.floor(i / sut) * gh;
      const tarama = o.k >= 100000;
      const renk = o.l === "T2" ? R.turkuaz : R.mavi;
      g.fillStyle = tarama ? R.dolgu : renk;
      g.strokeStyle = tarama ? R.gri : renk; g.lineWidth = tarama ? 1 : 2;
      g.beginPath(); g.roundRect(x + 2, y + 2, gw - 4, gh - 4, 5); g.fill(); if (tarama) g.stroke();
      g.fillStyle = tarama ? R.soluk : R.ic; g.font = "600 12px Consolas, monospace"; g.textAlign = "center";
      g.fillText(tarama ? "tarama" : o.k % 10000, x + gw / 2, y + gh / 2 + 4);
    });
  }

  function grafik() {
    const R = renkler(), cv = $("arc-grafik"), g = cv.getContext("2d"), W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    g.strokeStyle = R.cizgi; g.lineWidth = 1; g.fillStyle = R.soluk; g.font = "12px Segoe UI, sans-serif";
    for (let i = 0; i <= 4; i++) { const y = 10 + (H - 20) * i / 4; g.beginPath(); g.moveTo(38, y); g.lineTo(W - 6, y); g.stroke(); g.fillText(`%${100 - i * 25}`, 2, y + 4); }
    for (const [ad, renk] of [["lru", R.bakir], ["arc", R.mavi]]) {
      const d = seri[ad]; if (d.length < 2) continue;
      g.strokeStyle = renk; g.lineWidth = 2.2; g.beginPath();
      d.forEach((v, i) => { const x = 38 + (W - 44) * i / 299, y = 10 + (H - 20) * (1 - v); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.stroke();
    }
  }

  function ciz() {
    izgara("arc-lru", lru.icerik().reverse());
    izgara("arc-arc", arc.icerik().reverse());
    grafik();
    $("arc-lru-oran").textContent = sayac ? yuzde(oran(pencere.lru)) : "—";
    $("arc-arc-oran").textContent = sayac ? yuzde(oran(pencere.arc)) : "—";
    $("arc-p").style.width = (100 * arc.p / C) + "%";
    $("arc-p-y").textContent = `T1 için ayrılan pay: ${sayi(arc.p, 0)} / ${C}`;
    $("arc-listeler").innerHTML = `<span class="t1">T1 ${arc.T1.size}</span> · <span class="t2">T2 ${arc.T2.size}</span> · yakın zamanda atılanlar: ${arc.B1.size} + ${arc.B2.size}`;
    $("arc-istek").textContent = `${sayi(sayac, 0)} istek işlendi`;
  }

  $("arc-basla").addEventListener("click", () => {
    calisiyor = !calisiyor;
    $("arc-basla").textContent = calisiyor ? "Duraklat" : "Devam et";
    if (calisiyor) adim(); else cancelAnimationFrame(raf);
  });
  $("arc-sifirla").addEventListener("click", sifirla);
  $("arc-yuk").addEventListener("change", sifirla);
  window.addEventListener("sekme", (e) => { if (e.detail !== "arc" && calisiyor) $("arc-basla").click(); });
  window.addEventListener("tema", ciz);
  // Sayfa boş açılmasın: ilk açılışta 6 000 istek işlenmiş hâliyle, duraklatılmış göster
  const isit = () => { const h = $("arc-hiz").value; $("arc-hiz").value = 40; calisiyor = false; for (let i = 0; i < 150; i++) adim(); $("arc-hiz").value = h; };
  sifirla(); isit();
  if (DEMO) { $("arc-hiz").value = 60; for (let i = 0; i < 300; i++) { calisiyor = false; adim(); } }
})();
