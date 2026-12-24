// Bağımlılıksız, etkileşimli SVG grafik kütüphanesi (çubuk: dikey/yatay/gruplu/yığılmış, çizgi)
// İpucu, açılıp kapanabilen lejant, logaritmik eksen, vurgu, boyuta duyarlı yeniden çizim.
"use strict";
const Grafik = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const PALET = ["mavi", "bakir", "turkuaz", "gri", "m1", "m3"].map((a) => `var(--s-${a})`);
  const sv = (etiket, oz = {}, ebeveyn) => {
    const e = document.createElementNS(NS, etiket);
    for (const [k, v] of Object.entries(oz)) if (v !== undefined && v !== null) e.setAttribute(k, v);
    if (ebeveyn) ebeveyn.appendChild(e);
    return e;
  };
  // Türkçe yazım: binlik ayırıcı bölünmez boşluk, ondalık ayırıcı virgül
  const bosluklu = (s) => s.replace(/\./g, "\u00a0");
  const sayi = (v, b) => {
    if (v === null || v === undefined || Number.isNaN(v)) return "—";
    if (b !== undefined) return bosluklu(v.toLocaleString("tr-TR", { minimumFractionDigits: b, maximumFractionDigits: b }));
    const m = Math.abs(v);
    const ond = m >= 100 ? 0 : m >= 10 ? 1 : m >= 1 ? 2 : m === 0 ? 0 : 3;
    return bosluklu(v.toLocaleString("tr-TR", { maximumFractionDigits: ond }));
  };

  // ---------------------------------------------------------------- ipucu
  let ipucu;
  function ipucuGoster(olay, baslik, satirlar) {
    if (!ipucu) { ipucu = document.createElement("div"); ipucu.className = "ipucu-kutu"; document.body.appendChild(ipucu); }
    ipucu.innerHTML = `<div class="b">${baslik}</div>` + satirlar.map(([renk, ad, deger]) =>
      `<div class="s">${renk ? `<i style="background:${renk}"></i>` : ""}<span>${ad}</span><b>${deger}</b></div>`).join("");
    const w = ipucu.offsetWidth, h = ipucu.offsetHeight;
    let x = olay.clientX + 16, y = olay.clientY + 14;
    if (x + w > innerWidth - 8) x = olay.clientX - w - 16;
    if (y + h > innerHeight - 8) y = olay.clientY - h - 14;
    ipucu.style.left = x + "px"; ipucu.style.top = y + "px"; ipucu.classList.add("acik");
  }
  const ipucuGizle = () => ipucu && ipucu.classList.remove("acik");

  // ---------------------------------------------------------------- ölçek
  function guzelAdim(aralik, hedef = 5) {
    const ham = aralik / hedef, us = Math.pow(10, Math.floor(Math.log10(ham))), k = ham / us;
    return (k < 1.5 ? 1 : k < 3 ? 2 : k < 7 ? 5 : 10) * us;
  }
  function olcek(min, maks, log, kesin) {
    if (log) {
      const a = Math.floor(Math.log10(Math.max(min, 1e-9))), b = Math.ceil(Math.log10(maks));
      const tik = []; for (let i = a; i <= b; i++) tik.push(Math.pow(10, i));
      return { min: Math.pow(10, a), maks: Math.pow(10, b), tik, f: (v) => (Math.log10(Math.max(v, Math.pow(10, a))) - a) / (b - a || 1) };
    }
    const adim = guzelAdim(maks - min || 1);
    const ust = kesin ? maks : Math.ceil(maks / adim) * adim, alt = Math.min(0, Math.floor(min / adim) * adim);
    const tik = []; for (let v = alt; v <= ust + (kesin ? 0 : adim / 2); v += adim) tik.push(+v.toPrecision(12));
    return { min: alt, maks: ust, tik, f: (v) => (v - alt) / (ust - alt || 1) };
  }

  // ---------------------------------------------------------------- lejant + yeniden çizim çerçevesi
  function cerceve(kap, secenek, ciz) {
    kap.innerHTML = "";
    kap.classList.add("grafik-kap");
    const kapali = new Set(secenek.kapali || []);
    const svgKap = document.createElement("div");
    kap.appendChild(svgKap);
    let lejant;
    if (secenek.lejant !== false && secenek.seriler.length > 1) {
      lejant = document.createElement("div"); lejant.className = "grafik-lejant"; kap.appendChild(lejant);
      secenek.seriler.forEach((s, i) => {
        const e = document.createElement("button"); e.type = "button";
        e.innerHTML = `<i style="background:${s.renk || PALET[i % PALET.length]}"></i>${s.ad}`;
        e.setAttribute("aria-pressed", !kapali.has(i));
        e.title = "Gizle / göster";
        e.onclick = () => {
          kapali.has(i) ? kapali.delete(i) : kapali.add(i);
          if (kapali.size === secenek.seriler.length) kapali.delete(i);
          e.setAttribute("aria-pressed", !kapali.has(i)); yap(false);
        };
        lejant.appendChild(e);
      });
    }
    let sonW = 0;
    const yap = (anim = true) => {
      const W = Math.max(280, kap.clientWidth || 600);
      sonW = W; svgKap.innerHTML = "";
      const svg = sv("svg", { viewBox: `0 0 ${W} ${secenek.yukseklik || 320}`, height: secenek.yukseklik || 320, role: "img", "aria-label": secenek.baslik || "grafik" });
      if (!anim) svg.classList.add("animsiz");
      svgKap.appendChild(svg);
      ciz(svg, W, secenek.yukseklik || 320, kapali, anim);
    };
    yap();
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => { const w = kap.clientWidth; if (w && Math.abs(w - sonW) > 4) yap(false); });
      ro.observe(kap);
    }
    return { yenile: () => yap(false) };
  }

  // Dar alanda kategori adını sözcüklerden satırlara böl
  function bol(s, genislik) {
    const satir = [];
    for (const k of s.split(" ")) {
      const son = satir.at(-1);
      if (son !== undefined && (son + " " + k).length * 6.6 <= genislik) satir[satir.length - 1] = son + " " + k; else satir.push(k);
    }
    return satir;
  }

  // ---------------------------------------------------------------- çubuk grafik
  // secenek: {kategoriler, seriler:[{ad, degerler, renk}], birim, yatay, yigin, log, bicim, vurgu, renkFn, degerYaz, yEtiket}
  function cubuk(kap, secenek) {
    const kats = secenek.kategoriler, seriler = secenek.seriler;
    seriler.forEach((s, i) => { s.renk = s.renk || PALET[i % PALET.length]; });
    const bicim = secenek.bicim || ((v) => sayi(v) + (secenek.birim ? " " + secenek.birim : ""));
    return cerceve(kap, secenek, (svg, W, H, kapali, anim) => {
      const gorunur = seriler.map((s, i) => i).filter((i) => !kapali.has(i));
      const yatay = !!secenek.yatay;
      const solBos = yatay ? Math.min(W * 0.42, secenek.solBosluk || Math.min(280, 14 + 7 * Math.max(...kats.map((k) => String(k).length)))) : 58;
      const pad = { l: solBos, r: yatay && !(secenek.yigin && !secenek.toplamYaz) ? 70 : 16, t: 16, b: yatay ? 30 : (secenek.altBosluk || 46) };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      let degerler = [];
      if (secenek.yigin) kats.forEach((_, k) => degerler.push(gorunur.reduce((a, i) => a + (seriler[i].degerler[k] || 0), 0)));
      else gorunur.forEach((i) => degerler.push(...seriler[i].degerler.filter((v) => v !== null && v !== undefined)));
      // E12: hata çubukları (güven aralığı), tek tek tekrarlar ve tek koşu işaretleri ölçeğe dahil
      gorunur.forEach((i) => { const s = seriler[i];
        (s.hata || []).forEach((h) => h && degerler.push(h[1]));
        (s.noktalar || []).forEach((n) => n && degerler.push(...n));
        (s.tek || []).forEach((v) => v !== null && v !== undefined && degerler.push(v)); });
      const pozitif = degerler.filter((v) => v > 0);
      const o = olcek(secenek.log ? Math.min(...pozitif) : Math.min(0, ...degerler), secenek.maks || Math.max(...degerler, secenek.log ? 1 : 0) * (secenek.degerYaz === false ? 1.02 : 1.1), secenek.log, !!secenek.maks);
      const g = sv("g", { transform: `translate(${pad.l},${pad.t})` }, svg);
      const eksen = sv("g", { class: "eksen" }, g);
      // ızgara + değer ekseni
      const seyrek = yatay ? Math.ceil((o.tik.length * 44) / iw) : 1;      // dar ekranda eksen sayıları üst üste binmesin
      for (const [ti, t] of o.tik.entries()) {
        const p = o.f(t);
        if (yatay) {
          if (ti % seyrek) continue;
          const x = p * iw;
          sv("line", { x1: x, x2: x, y1: 0, y2: ih, class: "izgara-cizgi" }, eksen);
          sv("text", { x, y: ih + 18, "text-anchor": "middle" }, eksen).textContent = secenek.tikBicim ? secenek.tikBicim(t) : sayi(t);
        } else {
          const y = ih - p * ih;
          sv("line", { x1: 0, x2: iw, y1: y, y2: y, class: "izgara-cizgi" }, eksen);
          sv("text", { x: -8, y: y + 4, "text-anchor": "end" }, eksen).textContent = secenek.tikBicim ? secenek.tikBicim(t) : sayi(t);
        }
      }
      if (secenek.yEtiket && !yatay) {
        const e = sv("text", { class: "eksen-ad", transform: `translate(${-pad.l + 13},${ih / 2}) rotate(-90)`, "text-anchor": "middle" }, g);
        e.textContent = secenek.yEtiket;
      }
      if (secenek.yEtiket && yatay) sv("text", { class: "eksen-ad", x: iw, y: ih + 30, "text-anchor": "end" }, g).textContent = secenek.yEtiket;
      // kategori bantları
      const bant = (yatay ? ih : iw) / kats.length;
      const ic = bant * (secenek.yigin || gorunur.length === 1 ? 0.62 : 0.78);
      const tek = secenek.yigin ? ic : ic / Math.max(1, gorunur.length);
      const katGrup = sv("g", {}, g);
      kats.forEach((kat, k) => {
        const kg = sv("g", { class: "kat" }, katGrup);
        const merkez = bant * k + bant / 2;
        // kategori etiketi
        if (yatay) {
          const satirlar = bol(String(kat).replace(/\n/g, " "), pad.l - 12);
          satirlar.forEach((s, si) => { sv("text", { x: -10, y: merkez + 4 + (si - (satirlar.length - 1) / 2) * 14, "text-anchor": "end", class: "kat-yazi" }, kg).textContent = s; });
        } else {
          const satirlar = String(kat).split("\n").flatMap((s) => (s.length * 6.6 > bant && s.includes(" ") ? bol(s, bant) : [s]));
          satirlar.forEach((s, si) => {
            const t = sv("text", { x: merkez, y: ih + 17 + si * 13, "text-anchor": "middle", class: "kat-yazi" }, kg);
            t.textContent = s;
          });
        }
        let birikim = 0;
        gorunur.forEach((i, sira) => {
          const s = seriler[i], v = s.degerler[k];
          if (v === null || v === undefined || (secenek.yigin && !v)) return;   // yığında sıfır dilim çizilmez
          const renk = (secenek.renkFn && secenek.renkFn(k, i, v)) || s.renk;
          let x, y, w, h;
          const p0 = secenek.yigin ? o.f(birikim) : o.f(secenek.log ? o.min : 0), p1 = o.f(secenek.yigin ? birikim + v : v);
          if (yatay) {
            y = merkez - ic / 2 + (secenek.yigin ? 0 : sira * tek); h = tek - (secenek.yigin ? 0 : 2);
            x = Math.min(p0, p1) * iw; w = Math.max(1.5, Math.abs(p1 - p0) * iw);
          } else {
            x = merkez - ic / 2 + (secenek.yigin ? 0 : sira * tek); w = tek - (secenek.yigin ? 0 : 2);
            y = ih - Math.max(p0, p1) * ih; h = Math.max(1.5, Math.abs(p1 - p0) * ih);
          }
          const r = sv("rect", { x, y, width: Math.max(0, w), height: Math.max(0, h), rx: Math.min(5, (yatay ? h : w) / 3), fill: renk, class: "cubuk " + (yatay ? "yatay" : "dikey") + (v < 0 ? " ters" : "") }, kg);
          if (secenek.vurgu && secenek.vurgu.includes(k)) { r.setAttribute("stroke", "var(--yazi)"); r.setAttribute("stroke-width", "1.5"); }
          r.addEventListener("mousemove", (e) => {
            const sat = gorunur.map((j) => [seriler[j].renk, seriler[j].ad, bicim(seriler[j].degerler[k], j, k)]);
            if (secenek.yigin) sat.push(["", "Toplam", bicim(gorunur.reduce((a, j) => a + (seriler[j].degerler[k] || 0), 0))]);
            ipucuGoster(e, String(kat).replace(/\n/g, " "), secenek.ipucuEk ? sat.concat(secenek.ipucuEk(k)) : sat);
            katGrup.classList.add("soluk"); kg.querySelectorAll("rect").forEach((q) => q.classList.add("ust-oda"));
          });
          r.addEventListener("mouseleave", () => { ipucuGizle(); katGrup.classList.remove("soluk"); kg.querySelectorAll("rect").forEach((q) => q.classList.remove("ust-oda")); });
          if (!yatay && !secenek.yigin) {
            const cx = x + w / 2, py = (u) => ih - o.f(u) * ih;
            const hk = s.hata && s.hata[k] && s.hata[k].map((u) => Math.max(o.min, u));   // aralık eksenin altına taşmasın
            if (hk) {
              const hg = sv("g", { class: "hata-cubugu" }, kg);
              sv("line", { x1: cx, x2: cx, y1: py(hk[0]), y2: py(hk[1]) }, hg);
              for (const u of hk) sv("line", { x1: cx - Math.min(9, w / 3), x2: cx + Math.min(9, w / 3), y1: py(u), y2: py(u) }, hg);
            }
            (s.noktalar && s.noktalar[k] || []).forEach((u, j, a) => sv("circle", { cx: cx + (a.length > 1 ? (j / (a.length - 1) - 0.5) * Math.min(w * 0.55, 26) : 0), cy: py(u), r: 2.6, fill: "var(--yuzey)", stroke: "var(--yazi)", "stroke-width": 1, opacity: 0.85 }, kg));
            const tk = s.tek && s.tek[k];
            if (tk !== null && tk !== undefined) {
              const dx = cx + Math.min(w / 2 + 7, 22), dy = py(tk);
              sv("path", { d: `M${dx} ${dy - 5}L${dx + 5} ${dy}L${dx} ${dy + 5}L${dx - 5} ${dy}Z`, fill: "var(--s-kirmizi)", stroke: "var(--yuzey)", "stroke-width": 1 }, kg);
            }
          }
          // değer yazısı
          if (secenek.degerYaz !== false && !secenek.yigin && (gorunur.length <= 2 || secenek.degerYaz === true) && (yatay ? h >= 11 : w >= 18)) {
            const t = sv("text", yatay ? { x: x + w + 6, y: y + h / 2 + 4 } : s.hata ? (w >= 130 ? { x: x + 4, y: y - 6 } : { x: x + w / 2, y: Math.max(10, ih - o.f(Math.max(v, s.hata[k]?.[1] || 0, ...(s.noktalar?.[k] || []), s.tek?.[k] || 0)) * ih - 10), "text-anchor": "middle" }) : { x: x + w / 2, y: y - 5, "text-anchor": "middle" }, kg);
            t.setAttribute("class", "deger-yazi"); t.textContent = (secenek.kisaBicim || bicim)(v, i, k);
          }
          if (secenek.yigin && secenek.degerYaz !== false && (yatay ? w > 34 : h > 16)) {
            const t = sv("text", yatay ? { x: x + w / 2, y: y + h / 2 + 4, "text-anchor": "middle" } : { x: x + w / 2, y: y + h / 2 + 4, "text-anchor": "middle" }, kg);
            t.setAttribute("class", "deger-yazi ic"); t.style.fill = renk.replace("--s-", "--y-").replace(/--y-m\d/, "--yazi"); t.textContent = (secenek.kisaBicim || bicim)(v, i, k);
          }
          birikim += v;
        });
        if (secenek.yigin && secenek.toplamYaz) {
          const top = gorunur.reduce((a, j) => a + (seriler[j].degerler[k] || 0), 0);
          const p = o.f(top);
          const t = sv("text", yatay ? { x: p * iw + 6, y: merkez + 4 } : { x: merkez, y: ih - p * ih - 5, "text-anchor": "middle" }, kg);
          t.setAttribute("class", "deger-yazi"); t.textContent = secenek.toplamYaz(top, k);
        }
      });
      // sıfır çizgisi / eksen
      if (yatay) sv("line", { x1: o.f(secenek.log ? o.min : 0) * iw, x2: o.f(secenek.log ? o.min : 0) * iw, y1: 0, y2: ih }, eksen);
      else sv("line", { x1: 0, x2: iw, y1: ih - o.f(secenek.log ? o.min : 0) * ih, y2: ih - o.f(secenek.log ? o.min : 0) * ih }, eksen);
      // yatay referans çizgisi
      for (const ref of secenek.referans || []) {
        const p = o.f(ref.deger);
        const rg = sv("g", {}, g);
        if (yatay) sv("line", { x1: p * iw, x2: p * iw, y1: -6, y2: ih, stroke: ref.renk || "var(--soluk)", "stroke-dasharray": "5 4", "stroke-width": 1.5 }, rg);
        else sv("line", { x1: 0, x2: iw, y1: ih - p * ih, y2: ih - p * ih, stroke: ref.renk || "var(--soluk)", "stroke-dasharray": "5 4", "stroke-width": 1.5 }, rg);
        const t = sv("text", yatay ? { x: p * iw + 4, y: -2 } : { x: iw - 4, y: ih - p * ih - 6, "text-anchor": "end" }, rg);
        t.textContent = ref.etiket; t.style.fill = "var(--yazi2)"; t.style.fontSize = "12.5px"; t.style.fontWeight = 600;
      }
    });
  }

  // ---------------------------------------------------------------- çizgi grafik
  // secenek: {x:[...], seriler:[{ad, degerler, renk, kesik, alan}], xEtiket, yEtiket, birim, yMaks, yMin, xBicim, isaretler:[{x, etiket, renk}], bolgeler:[{x1,x2,etiket,renk}]}
  function cizgi(kap, secenek) {
    const X = secenek.x, seriler = secenek.seriler;
    seriler.forEach((s, i) => { s.renk = s.renk || PALET[i % PALET.length]; });
    const bicim = secenek.bicim || ((v) => sayi(v) + (secenek.birim ? " " + secenek.birim : ""));
    const xBicim = secenek.xBicim || ((v) => sayi(v));
    const sayisal = X.every((v) => typeof v === "number");
    return cerceve(kap, secenek, (svg, W, H, kapali, anim) => {
      const pad = { l: 60, r: 22, t: 18, b: secenek.xEtiket ? 46 : 32 };
      const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
      const gorunur = seriler.map((s, i) => i).filter((i) => !kapali.has(i));
      const hepsi = gorunur.flatMap((i) => seriler[i].degerler).filter((v) => v !== null && v !== undefined);
      const o = olcek(secenek.yMin ?? Math.min(0, ...hepsi), secenek.yMaks ?? Math.max(...hepsi) * 1.08, secenek.log);
      const xMin = sayisal ? Math.min(...X) : 0, xMaks = sayisal ? Math.max(...X) : X.length - 1;
      const xf = (v, i) => (sayisal ? (v - xMin) / (xMaks - xMin || 1) : i / Math.max(1, X.length - 1)) * iw;
      const yf = (v) => ih - o.f(v) * ih;
      const g = sv("g", { transform: `translate(${pad.l},${pad.t})` }, svg);
      const eksen = sv("g", { class: "eksen" }, g);
      for (const t of o.tik) {
        sv("line", { x1: 0, x2: iw, y1: yf(t), y2: yf(t), class: "izgara-cizgi" }, eksen);
        sv("text", { x: -8, y: yf(t) + 4, "text-anchor": "end" }, eksen).textContent = secenek.tikBicim ? secenek.tikBicim(t) : sayi(t);
      }
      // x tikleri
      let xTik = sayisal ? olcek(xMin, xMaks).tik.filter((t) => t >= xMin && t <= xMaks) : X.map((_, i) => i);
      if (secenek.xTik) xTik = secenek.xTik;
      else if (sayisal && X.length <= 12) xTik = X;
      for (const t of xTik) {
        const x = sayisal ? xf(t) : xf(null, t);
        sv("text", { x, y: ih + 18, "text-anchor": "middle" }, eksen).textContent = sayisal ? xBicim(t) : X[t];
      }
      sv("line", { x1: 0, x2: iw, y1: ih, y2: ih }, eksen);
      if (secenek.xEtiket) sv("text", { class: "eksen-ad", x: iw / 2, y: ih + 38, "text-anchor": "middle" }, g).textContent = secenek.xEtiket;
      if (secenek.yEtiket) sv("text", { class: "eksen-ad", transform: `translate(${-48},${ih / 2}) rotate(-90)`, "text-anchor": "middle" }, g).textContent = secenek.yEtiket;
      for (const b of secenek.bolgeler || []) {
        const x1 = xf(b.x1), x2 = xf(b.x2);
        sv("rect", { x: x1, y: 0, width: Math.max(1, x2 - x1), height: ih, fill: b.renk || "var(--s-kirmizi)", opacity: 0.12 }, g);
        const t = sv("text", { x: (x1 + x2) / 2, y: 14, "text-anchor": "middle" }, g);
        t.textContent = b.etiket; t.style.fill = "var(--kotu)"; t.style.fontSize = "12.5px"; t.style.fontWeight = 650;
      }
      for (const m of secenek.isaretler || []) {
        const x = xf(m.x);
        sv("line", { x1: x, x2: x, y1: 0, y2: ih, stroke: m.renk || "var(--soluk)", "stroke-dasharray": "5 4", "stroke-width": 1.5 }, g);
        const t = sv("text", { x: x - 6, y: m.y ?? 30, "text-anchor": "end" }, g);
        t.textContent = m.etiket; t.style.fill = "var(--yazi2)"; t.style.fontSize = "12.5px"; t.style.fontWeight = 650;
      }
      gorunur.forEach((i) => {
        const s = seriler[i];
        const noktalar = s.degerler.map((v, k) => (v === null || v === undefined ? null : [xf(X[k], k), yf(v)])).filter(Boolean);
        if (!noktalar.length) return;
        const d = noktalar.map((p, k) => (k ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join("");
        if (s.alan !== false && secenek.alan) sv("path", { d: d + `L${noktalar.at(-1)[0]},${ih}L${noktalar[0][0]},${ih}Z`, fill: s.renk, class: "alan" }, g);
        const p = sv("path", { d, stroke: s.renk, class: "cizgi", "stroke-width": s.kalinlik || 2.6 }, g);
        if (s.kesik) p.setAttribute("stroke-dasharray", "7 5");
        if (noktalar.length <= 40 && secenek.nokta !== false) noktalar.forEach(([x, y]) => sv("circle", { cx: x, cy: y, r: 3.6, fill: s.renk, class: "nokta" }, g));
      });
      // etkileşim katmanı
      const imlec = sv("line", { y1: 0, y2: ih, class: "imlec", visibility: "hidden" }, g);
      const kat = sv("rect", { x: 0, y: 0, width: iw, height: ih, fill: "transparent" }, g);
      kat.addEventListener("mousemove", (e) => {
        const r = kat.getBoundingClientRect(), mx = (e.clientX - r.left) * (iw / r.width);
        let en = 0, fark = Infinity;
        X.forEach((v, k) => { const d = Math.abs(xf(v, k) - mx); if (d < fark) { fark = d; en = k; } });
        const x = xf(X[en], en);
        imlec.setAttribute("x1", x); imlec.setAttribute("x2", x); imlec.setAttribute("visibility", "visible");
        ipucuGoster(e, (secenek.xAd ? secenek.xAd + ": " : "") + (sayisal ? xBicim(X[en]) : X[en]),
          gorunur.map((i) => [seriler[i].renk, seriler[i].ad, bicim(seriler[i].degerler[en], i, en)]));
      });
      kat.addEventListener("mouseleave", () => { imlec.setAttribute("visibility", "hidden"); ipucuGizle(); });
    });
  }

  return { cubuk, cizgi, sayi, PALET, ipucuGoster, ipucuGizle };
})();
