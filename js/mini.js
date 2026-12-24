// Her deneyin tek bakışta okunan küçük grafiği. Bütün değerler ham kayıtlardan gelir.
"use strict";
const Mini = (() => {
  const R = (a) => `var(--s-${a})`, f = (v, b) => sayi(v, b);
  const deney = (k) => B20.deneyler.find((d) => d.kod === k);
  const bul = (k, o) => deney(k).kayitlar.find((r) => Object.entries(o).every(([a, b]) => (b === true ? r[a] !== undefined && r[a] !== null : r[a] === b)));
  // satır: [ad, değer, yazı, renk]
  function cubuk(satirlar, { genislik = 104, maks } = {}) {
    const M = maks || Math.max(...satirlar.map((s) => s[1]));
    return el("div", { class: "mini", style: `--ad:${genislik}px` }, ...satirlar.map(([ad, v, yazi, renk]) =>
      el("div", { class: "mini-cubuk" }, el("span", {}, ad), el("div", { class: "iz" }, el("i", { style: `width:calc((100% - 92px) * ${(v / M).toFixed(4)});--r:${renk}` }), el("b", {}, yazi)))));
  }
  // kareler tek tek blok konumu değil, oran gösterir: önce yanlışlar, sonra doğrular
  function waffle(yanlis, toplam, sutun, etiket) {
    const yol = (a, b) => { let s = ""; for (let i = a; i < b; i++) s += `M${(i % sutun) * 10} ${Math.floor(i / sutun) * 10}h8v8h-8z`; return s; };
    return `<svg class="waffle" viewBox="0 0 ${sutun * 10 - 2} ${Math.ceil(toplam / sutun) * 10 - 2}" role="img" aria-label="${etiket}"><path class="y" d="${yol(0, yanlis)}"/><path class="d" d="${yol(yanlis, toplam)}"/></svg>`;
  }
  const svg = (ic, etiket) => el("div", { class: "mini", html: `<svg viewBox="0 0 320 112" role="img" aria-label="${etiket}">${ic}</svg>` });

  const CIZ = {
    E07() { const r = bul("E07", { senaryo: "ext4_veri_bloklari" }), z = bul("E07", { senaryo: "zfs_mirror" });
      return el("div", { class: "mini", style: "grid-template-columns:1fr 1fr;gap:6px 18px" }, ...[["ext4", r.son_farkli_mib], ["ZFS mirror", z.son_farkli_mib]].map(([ad, y]) =>
        el("div", {}, el("div", { html: waffle(y, 512, 32, `${ad}: 512 parçanın ${y} tanesi yanlış`) }), el("div", { class: "alt-yazi", style: "margin-top:6px" }, `${ad}: ${f(y)} yanlış`)))); },
    E06() { const r = bul("E06", { geri_donus_s: true });
      return cubuk([["Saldırı", r.saldiri_s, f(r.saldiri_s, 1) + " s", R("kirmizi")], ["Geri dönüş", r.geri_donus_s, f(r.geri_donus_s, 2) + " s", R("yesil")]]); },
    E08() { const r = bul("E08", { asama: "2_disk_arizali" });
      return el("div", { class: "mini" }, el("div", { class: "mini-disk", role: "img", "aria-label": "Altı diskten ikisi arızalı" }, ...[0, 1, 0, 0, 1, 0].map((x) => el("i", { class: x ? "x" : null }))),
        el("div", { class: "alt-yazi", html: `İki disk yokken <b>${r.dogru_parca} / ${r.toplam_parca}</b> parça doğru okundu` })); },
    E11() { const r = bul("E11", { asama: "sonra" });
      return cubuk([["fsync'li kayıp", 0, "0 s", R("yesil")], ["fsync'siz kayıp", r.async_kayip_s, f(r.async_kayip_s, 2) + " s", R("kirmizi")]], { genislik: 112 }); },
    H2() { const S = deney("H2").host.senaryolar, o = (re) => 100 * Object.entries(S).find(([k]) => re.test(k))[1].tutarli_oran;
      return cubuk([["Yerinde", o(/Yerinde.*bariyersiz/), R("kirmizi")], ["Günlüklü", o(/Günlüklü.*bariyersiz/), R("sari")], ["ZFS", o(/FLUSH/), R("yesil")]].map(([a, v, r]) => [a, v, "%" + f(v, 0), r]), { maks: 100, genislik: 76 }); },
    E04() { const g = (n) => bul("E04", { bolum: "A_arc", onbellek: "all", gecis: n }).MiBps;
      return cubuk([["İlk okuma", g(1), f(Math.floor(g(1)), 0) + " MiB/s", R("gri")], ["RAM'den", g(2), f(g(2), 0) + " MiB/s", R("mavi")]], { genislik: 78 }); },
    H1() { const h = deney("H1").host, Y = h.is_yukleri.tarama, n = h.boyutlar.length, x = (i) => 4 + (i / (n - 1)) * 268, y = (v) => 106 - v * 100;
      const son = ["ARC", "LRU"].map((a) => [a, Y[a][Math.floor(n / 2)], a === "ARC" ? "mavi" : "bakir"]);
      return svg(`<path d="M4 6V106H276" fill="none" stroke="var(--cizgi2)"/>` + son.map(([a, , r]) => `<polyline points="${Y[a].map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}" fill="none" stroke="var(--s-${r})" stroke-width="3.5" stroke-linejoin="round"/>`).join("") +
        `<rect x="282" y="8" width="12" height="12" rx="2" fill="var(--s-mavi)"/><text x="282" y="36">ARC</text><rect x="282" y="58" width="12" height="12" rx="2" fill="var(--s-bakir)"/><text x="282" y="86">LRU</text>`, "Önbellek büyüdükçe ARC ve LRU isabet oranı"); },
    E03() { return cubuk(["4K", "16K", "128K", "1M"].map((r) => { const v = bul("E03", { recordsize: r, test: "rastgele_yazma_4k" }).yazma_iops; return [r, v, f(v, 0) + " IOPS", r === "1M" ? R("bakir") : R("mavi")]; }), { genislik: 44 }); },
    E05() { const g = (slog, sync) => bul("E05", { slog, sync, fsync_her_yazma: 1 }).yazma_iops;
      return cubuk([["Güvenli", g("yok", "standard"), R("mavi")], ["SLOG'lu", g("var", "standard"), R("turkuaz")], ["sync kapalı", g("yok", "disabled"), R("kirmizi")]].map(([a, v, r]) => [a, v, f(v, 0) + " IOPS", r]), { genislik: 86 }); },
    E13() { const g = (k) => bul("E13", { olcum: "ozet", senaryo: k }).txg_acik_medyan_ms / 1000;
      return cubuk([["Sınır 5 s", g("yavas"), R("mavi")], ["Sınır 1 s", g("yavas_t1"), R("turkuaz")], ["Disk yetişmez", g("hizli"), R("bakir")]].map(([a, v, r]) => [a, v, f(v, 1) + " s", r]), { genislik: 100 }); },
    E01() { const g = (t) => 100 * bul("E01", { topoloji: t, verim: true }).verim;
      return cubuk([["Stripe", g("stripe4"), R("gri")], ["RAIDZ2", g("raidz2_6"), R("m2")], ["RAIDZ3", g("raidz3_8"), R("m3")]].map(([a, v, r]) => [a, v, "%" + f(v, 0) + " alan", r]), { maks: 100, genislik: 62 }); },
    E02() { const g = (v) => bul("E02", { algoritma: "lz4", veri: v }).oran;
      return cubuk([["Günlük", g("gunluk"), R("mavi")], ["Metin", g("metin"), R("mavi")], ["Medya", g("rastgele"), R("gri")]].map(([a, v, r]) => [a, v, f(v, 2) + "×", r]), { genislik: 62 }); },
    E10() { const o = bul("E10", { yontem: "dedup_off" }), n = bul("E10", { yontem: "dedup_on" }), b = bul("E10", { yontem: "blok_klonlama" }), k = o.mantiksal_mib / (b.kopya + 1) + b.ek_alan_mib;
      return cubuk([["Normal", o.ayrilan_mib, R("gri")], ["dedup", n.ayrilan_mib, R("bakir")], ["Klonlama", k, R("mavi")]].map(([a, v, r]) => [a, v, f(v, 0) + " MiB", r]), { genislik: 76 }); },
    E09() { const g = (s) => bul("E09", { sifre: s, test: "sirali_okuma" }).okuma_MiBps;
      return cubuk([["AES-GCM", g("aes-256-gcm"), R("mavi")], ["AES-CCM", g("aes-256-ccm"), R("bakir")]].map(([a, v, r]) => [a, v, f(v, 0) + " MiB/s", r]), { genislik: 76 }); },
    E00b() { const m = (a) => Math.max(...deney("E00b").kayitlar.map((r) => r[a] || 0));
      return cubuk([["Okuma", m("okuma_MiBps"), R("mavi")], ["Yazma", m("yazma_MiBps"), R("bakir")]].map(([a, v, r]) => [a, v, f(v, 0) + " MiB/s", r]), { genislik: 58 }); },
    E12() { const T = 2.776, K = [["stripe4", "Stripe"], ["mirror2", "Mirror"], ["raidz2_6", "RAIDZ2"]].map(([t, ad]) => { const v = deney("E12").kayitlar.filter((r) => r.bolum === "topoloji" && r.topoloji === t && r.test === "sirali_yazma").map((r) => r.yazma_MiBps), n = v.length, m = v.reduce((a, b) => a + b, 0) / n, s = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)); return [ad, m, (T * s) / Math.sqrt(n)]; });
      const M = Math.max(...K.map((k) => k[1] + k[2])), x = (v) => 66 + (Math.max(0, v) / M) * 244;
      return svg(`<path d="M66 4V108" stroke="var(--cizgi2)"/>` + K.map(([ad, m, h], i) => { const y = 20 + i * 36; return `<text x="0" y="${y + 5}">${ad}</text><path d="M${x(m - h)} ${y}H${x(m + h)}M${x(m - h)} ${y - 7}v14M${x(m + h)} ${y - 7}v14" stroke="var(--yazi2)" stroke-width="2" fill="none"/><circle cx="${x(m)}" cy="${y}" r="7" fill="var(--s-mavi)"/>`; }).join(""), "Üç disk düzeninin ortalama yazma hızı ve güven aralıkları; aralıklar üst üste biniyor"); },
  };
  const ciz = (kod) => { try { return CIZ[kod](); } catch (h) { console.error("mini", kod, h); return el("div", { class: "mini" }); } };
  return { ciz, waffle };
})();
