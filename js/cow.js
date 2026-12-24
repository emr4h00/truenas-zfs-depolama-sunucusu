// ② Copy-on-Write: Merkle ağacı, txg, uberblock, snapshot ve rollback
"use strict";
(() => {
  const YUVA = 72;                                  // fiziksel blok yuvası sayısı
  const KELIME = ["ödev", "rapor", "sunum", "kod", "veri", "tez", "not", "foto", "arşiv", "liste", "plan", "özet", "taslak", "tablo", "grafik", "log"];
  let bloklar, yuvalar, canliKok, txg, snaplar, sonYazilan, id;

  function yeniBlok(tip, ozellik) {
    const b = { id: ++id, tip, txg, ...ozellik };
    b.cs = ozet(tip === "V" ? b.veri : b.cocuk.map((c) => bloklar[c].cs).join(""));
    let y = yuvalar.indexOf(null);
    if (y < 0) throw new Error("Disk dolu");
    yuvalar[y] = b.id; b.yuva = y;
    bloklar[b.id] = b;
    sonYazilan.add(b.id);
    return b.id;
  }

  function sifirla() {
    bloklar = {}; yuvalar = Array(YUVA).fill(null); txg = 1; snaplar = []; id = 0; sonYazilan = new Set();
    const v = Array.from({ length: 8 }, (_, i) => yeniBlok("V", { veri: KELIME[i] }));
    const i1 = yeniBlok("I", { cocuk: v.slice(0, 4) });
    const i2 = yeniBlok("I", { cocuk: v.slice(4) });
    canliKok = yeniBlok("K", { cocuk: [i1, i2] });
    $("cow-gunluk").innerHTML = "";
    gunluk("cow-gunluk", `txg 1: dosya sistemi oluşturuldu (11 blok)`, "bilgi-s");
    ciz();
  }

  function eris(kok, kume = new Set()) {
    kume.add(kok);
    for (const c of bloklar[kok].cocuk || []) eris(c, kume);
    return kume;
  }

  function topla() {
    const canli = eris(canliKok);
    const snapRef = new Set();
    snaplar.forEach((s) => eris(s.kok, snapRef));
    for (const [y, bid] of yuvalar.entries()) {
      if (bid !== null && !canli.has(bid) && !snapRef.has(bid)) { yuvalar[y] = null; delete bloklar[bid]; }
    }
    return { canli, snapRef };
  }

  function degistir() {
    sonYazilan = new Set();
    txg++;
    const k = rastgele(8), ii = k < 4 ? 0 : 1;
    const kok = bloklar[canliKok], ind = bloklar[kok.cocuk[ii]];
    const eskiV = bloklar[ind.cocuk[k % 4]];
    let yeniVeri;
    do { yeniVeri = KELIME[rastgele(KELIME.length)] + (rastgele(9) + 1); } while (yeniVeri === eskiV.veri);
    try {
      const v = yeniBlok("V", { veri: yeniVeri });
      const c = ind.cocuk.slice(); c[k % 4] = v;
      const i = yeniBlok("I", { cocuk: c });
      const kc = kok.cocuk.slice(); kc[ii] = i;
      canliKok = yeniBlok("K", { cocuk: kc });
    } catch (e) { gunluk("cow-gunluk", "Disk doldu! Eski snapshot'ları silmeden yer açılamaz (snapshot'lar blokları tutuyor).", "kotu"); txg--; return; }
    const once = Object.keys(bloklar).length;
    topla();
    const serbest = once - Object.keys(bloklar).length;
    gunluk("cow-gunluk", `txg ${txg}: "${eskiV.veri}" → "${yeniVeri}" · 3 yeni blok yazıldı (veri + dolaylı + kök), 0 blok yerinde değişti · ${serbest} eski blok serbest bırakıldı${serbest < 3 ? ` (${3 - serbest} tanesi snapshot tarafından tutuluyor)` : ""} · uberblock → txg ${txg}`, serbest < 3 ? "uyar" : "");
    ciz();
  }

  function snapAl() {
    const ad = `@snap${snaplar.length + 1}`;
    snaplar.push({ ad, kok: canliKok, txg });
    gunluk("cow-gunluk", `zfs snapshot tank/veri${ad} → yalnızca kök işaretçisi (txg ${txg}) saklandı: 0 blok kopyalandı, O(1)`, "iyi");
    ciz();
  }

  function geriAl() {
    const i = +$("cow-snap-liste").value;
    if (!snaplar.length || isNaN(i)) return;
    const s = snaplar[i];
    const silinen = snaplar.length - 1 - i;
    snaplar = snaplar.slice(0, i + 1);
    canliKok = s.kok; txg++; sonYazilan = new Set();
    const once = Object.keys(bloklar).length; topla();
    gunluk("cow-gunluk", `zfs rollback -r tank/veri${s.ad} → canlı ağaç txg ${s.txg} köküne döndü · ${once - Object.keys(bloklar).length} blok serbest${silinen ? ` · ${silinen} yeni snapshot silindi` : ""} · veri kopyalanmadı`, "iyi");
    ciz();
  }

  function ciz() {
    const { canli, snapRef } = topla();
    // ----- ağaç (SVG)
    const svg = $("cow-agac");
    const kok = bloklar[canliKok];
    const yer = {};
    yer[kok.id] = [410, 105];
    kok.cocuk.forEach((ic, a) => {
      yer[ic] = [a ? 615 : 205, 195];
      bloklar[ic].cocuk.forEach((v, b) => (yer[v] = [(a * 4 + b) * 100 + 60, 295]));
    });
    let h = "";
    const cizgi = (p, c) => `<path class="baglanti${sonYazilan.has(c) ? " yeni" : ""}" d="M${yer[p][0]},${yer[p][1] + 18} C${yer[p][0]},${(yer[p][1] + yer[c][1]) / 2} ${yer[c][0]},${(yer[p][1] + yer[c][1]) / 2} ${yer[c][0]},${yer[c][1] - 22}"/>`;
    h += `<path class="baglanti${sonYazilan.has(kok.id) ? " yeni" : ""}" d="M410,48 L410,82"/>`;
    for (const ic of kok.cocuk) { h += cizgi(kok.id, ic); for (const v of bloklar[ic].cocuk) h += cizgi(ic, v); }
    const dugum = (b, [x, y], baslik) => {
      const renk = snapRef.has(b.id) ? "var(--s-turkuaz)" : "var(--s-mavi)";
      const yeni = sonYazilan.has(b.id);
      const kutu = `fill="${renk}" fill-opacity=".2" stroke="${yeni ? "var(--yazi)" : renk}"`;
      if (b.tip === "V") {
        return `<g class="dugum"><rect x="${x - 45}" y="${y - 22}" width="90" height="58" ${kutu}/>
          <title>yuva ${b.yuva}, txg ${b.txg}</title>
          <text x="${x}" y="${y + 1}" text-anchor="middle" font-weight="700">${baslik}</text>
          <text x="${x}" y="${y + 23}" text-anchor="middle" class="alt">cs:${b.cs}</text></g>`;
      }
      return `<g class="dugum"><title>yuva ${b.yuva}, sağlama toplamı ${b.cs}, txg ${b.txg}</title><rect x="${x - 82}" y="${y - 22}" width="164" height="44" ${kutu}/>
        <text x="${x}" y="${y - 4}" text-anchor="middle" font-weight="700">${baslik}</text>
        <text x="${x}" y="${y + 14}" text-anchor="middle" class="alt">cs:${b.cs} · txg ${b.txg}</text></g>`;
    };
    h += `<g class="dugum"><rect x="310" y="4" width="200" height="44" fill="var(--yuzey3)" stroke="var(--soluk)"/><text x="410" y="22" text-anchor="middle" font-weight="700">UBERBLOCK · txg ${txg}</text><text x="410" y="40" text-anchor="middle" class="alt">kök: cs:${kok.cs}</text></g>`;
    h += dugum(kok, yer[kok.id], "Kök (objset)");
    kok.cocuk.forEach((ic, a) => {
      h += dugum(bloklar[ic], yer[ic], `Dolaylı L1-${a}`);
      bloklar[ic].cocuk.forEach((v) => (h += dugum(bloklar[v], yer[v], `"${bloklar[v].veri}"`)));
    });
    svg.innerHTML = h;
    // ----- fiziksel disk
    const disk = $("cow-disk"); disk.innerHTML = "";
    yuvalar.forEach((bid, y) => {
      let s = "";
      if (bid !== null) s = canli.has(bid) ? (snapRef.has(bid) ? "ortak" : "canli") : "snap";
      if (bid !== null && sonYazilan.has(bid)) s += " yeni";
      disk.append(el("div", { class: s, title: bid !== null ? `yuva ${y}: ${bloklar[bid].tip}${bloklar[bid].veri ? ' "' + bloklar[bid].veri + '"' : ""} (txg ${bloklar[bid].txg})` : `yuva ${y}: boş` }, bid !== null ? bloklar[bid].tip : ""));
    });
    // ----- snapshot listesi + istatistik
    $("cow-snap-liste").innerHTML = snaplar.length ? snaplar.map((s, i) => `<option value="${i}">${s.ad} (txg ${s.txg})</option>`).join("") : `<option value="">henüz yok</option>`;
    if (snaplar.length) $("cow-snap-liste").value = snaplar.length - 1;
    $("cow-snap-liste").disabled = $("cow-geri").disabled = !snaplar.length;
    const yalnizSnap = [...snapRef].filter((b) => !canli.has(b)).length;
    const doluYuva = yuvalar.filter((x) => x !== null).length;
    istatistikYaz("cow-ist", [
      ["İşlem grubu (txg)", txg],
      ["Güncel ağaçtaki blok", canli.size],
      ["Snapshot sayısı", snaplar.length],
      ["Yalnız snapshot'ların tuttuğu blok", yalnizSnap],
      ["Dolu / toplam yuva", `${doluYuva} / ${YUVA}`],
      ["Kök sağlama toplamı", `<code>${kok.cs}</code>`],
    ]);
  }

  $("cow-yaz").addEventListener("click", degistir);
  $("cow-snap").addEventListener("click", snapAl);
  $("cow-geri").addEventListener("click", geriAl);
  $("cow-sifirla").addEventListener("click", sifirla);
  sifirla();
  if (DEMO) { degistir(); snapAl(); degistir(); degistir(); }
})();
