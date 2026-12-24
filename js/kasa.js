// Sunucu kasasının ön yüzü: disk yuvaları, durum ışıkları. Ana sayfa (tıklanabilir model), canlı izleme ve üretim sayfası kullanır.
"use strict";
const Kasa = (() => {
  const SINIF = { ONLINE: "", INUSE: "", AVAIL: "bekler", OFFLINE: "uyar", DEGRADED: "uyar", FAULTED: "kotu", UNAVAIL: "bos", REMOVED: "bos" };
  const DURUM_AD = { ONLINE: "sağlam", REMOVED: "söküldü", UNAVAIL: "yok", FAULTED: "arızalı", OFFLINE: "çevrim dışı", DEGRADED: "eksik", AVAIL: "hazır bekliyor", INUSE: "devrede" };
  const BOLUM = { log: "SLOG", cache: "L2ARC", spare: "Sıcak yedek", spares: "Sıcak yedek", special: "Özel", dedup: "Dedup" };

  // disk: {ad, durum, alt (durum yerine yazılacak metin), hata}
  function yuva(d, tikla) {
    const y = el(tikla ? "button" : "div", { class: "yuva", type: tikla ? "button" : null, onclick: tikla ? () => tikla(d, y) : null },
      el("div", { class: "tepsi" }, el("div", { class: "led", "aria-hidden": "true" }, el("i"), el("i")), el("div", { class: "delik", "aria-hidden": "true" }),
        el("div", { class: "yz" }, el("div", { class: "ad" }, d.ad || "?"), el("div", { class: "d" }), d.hata !== undefined ? el("div", { class: "h" }, d.hata ? `${sayi(d.hata, 0)} hata` : "hata yok") : null),
        el("div", { class: "mandal", "aria-hidden": "true" })));
    durumla(y, d);
    return y;
  }
  function durumla(y, d) {
    const s = SINIF[d.durum] ?? "kotu", ad = DURUM_AD[d.durum] || d.durum;
    y.className = "yuva " + s;
    y.dataset.bos = `${d.ad}\n${ad}`;
    y.querySelector(".d").textContent = d.durum === "ONLINE" && d.alt ? d.alt : ad;
    if (y.tagName === "BUTTON") { y.setAttribute("aria-pressed", s === "bos"); y.setAttribute("aria-label", `${d.ad}, ${ad}. ${s === "bos" ? "Geri takmak" : "Sökmek"} için tıklayın`); }
  }
  // ana: {ad, alt, diskler}; yan: tek diskli yardımcı aygıtlar
  function ciz(ana, yan, { tikla, boy } = {}) {
    const bas = (a, b) => el("div", { class: "grup-ad" }, a, b ? el("span", {}, b) : null);
    return el("div", {}, el("div", { class: "kasa", style: boy ? `--yuva-boy:${boy}px` : null }, el("div", { class: "kulak", "aria-hidden": "true" }, el("i"), el("i")),
      el("div", { class: "on" + (yan.length ? "" : " tek") }, el("div", {}, bas(ana.ad, ana.alt), el("div", { class: "yuvalar" }, ...ana.diskler.map((d) => yuva(d, tikla)))),
        yan.length ? el("div", {}, bas("Yardımcı diskler"), el("div", { class: "ince" }, ...yan.map((d) => yuva(d)))) : null),
      el("div", { class: "kulak", "aria-hidden": "true" }, el("i"), el("i"))), el("div", { class: "kasa-dip" }));
  }
  const yaprak = (v) => (v.cocuk && v.cocuk.length ? v.cocuk.flatMap(yaprak) : [v]);
  // canli_panel.py'nin havuz özetinden kasa
  function havuzdan(topoloji, secenek) {
    const veri = topoloji.data || [], hata = (c) => (c.okuma_hata || 0) + (c.yazma_hata || 0) + (c.cksum_hata || 0);
    const disk = (c, alt) => ({ ad: c.ad, durum: c.durum, hata: hata(c), alt });
    // görevi devralan sıcak yedek hem veri hem yedek bölümünde görünür; TrueNAS onu yedek bölümünde UNAVAIL bildirir
    const calisan = new Set(veri.flatMap(yaprak).filter((c) => c.durum === "ONLINE").map((c) => c.guid)), yedekler = new Set((topoloji.spare || []).flatMap(yaprak).map((c) => c.guid));
    const yan = Object.entries(topoloji).filter(([b]) => b !== "data").flatMap(([b, vs]) => (vs || []).flatMap(yaprak).map((c) => disk(b === "spare" && calisan.has(c.guid) ? { ...c, durum: "INUSE" } : c, BOLUM[b] || b)));
    return ciz({ ad: "Veri diskleri", alt: veri.map((v) => (v.tur === "DISK" ? "tek disk" : v.tur)).join(" + "), diskler: veri.flatMap(yaprak).map((c) => disk(c, yedekler.has(c.guid) ? "yedek" : undefined)) }, yan, secenek);
  }
  return { ciz, durumla, havuzdan, yaprak, BOLUM };
})();
