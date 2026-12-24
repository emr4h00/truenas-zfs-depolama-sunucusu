// Canlı izleme: canli_panel.py çalışıyorsa SSE ile gerçek zamanlı; değilse kaydedilmiş gerçek oturumu oynatır
"use strict";
const CanliSayfa = (() => {
  const PENCERE = 90;            // grafiklerde görünen son 90 saniye (zaman eksenli)
  let seri, ui, kaynak = null, oynatma = null;
  let anT = 0;                   // geçerli olayın zamanı (s): oynatmada kayıt zamanı, canlıda saat
  const saat = () => performance.now() / 1000;
  const fmt = (b) => (b >= 2 ** 30 ? sayi(b / 2 ** 30, 2) + " GiB" : b >= 2 ** 20 ? sayi(b / 2 ** 20, 1) + " MiB" : sayi(b / 1024, 0) + " KiB");
  const sifirla = () => { seri = { r: [], w: [], hit: [], cpu: [] }; iostatVar = false; };
  const it = (a, v) => { a.push({ t: anT, v }); while (a.length && a[0].t < anT - PENCERE - 2) a.shift(); };

  function cizCanvas(c, diziler, renkler, maks) {
    const dpr = devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    if (!W) return;
    c.width = W * dpr; c.height = H * dpr;
    const g = c.getContext("2d"); g.scale(dpr, dpr);
    g.strokeStyle = temaRengi("--cizgi"); g.lineWidth = 1; g.setLineDash([3, 4]);
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, (H * i) / 4); g.lineTo(W, (H * i) / 4); g.stroke(); }
    g.setLineDash([]);
    const M = maks || Math.max(1, ...diziler.flat().map((p) => p.v)) * 1.15;
    const xOf = (t) => W - ((anT - t) / PENCERE) * W;
    g.fillStyle = temaRengi("--soluk"); g.font = "12px Segoe UI, sans-serif"; g.fillText(sayi(M, 0), 6, 14);
    diziler.forEach((d, k) => {
      if (!d.length) return;
      const renk = temaRengi(renkler[k]);
      g.beginPath(); g.strokeStyle = renk; g.lineWidth = 2.2;
      d.forEach((p, i) => { const x = xOf(p.t), y = H - (p.v / M) * H; i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.stroke();
      g.lineTo(xOf(d.at(-1).t), H); g.lineTo(xOf(d[0].t), H); g.closePath();
      g.globalAlpha = 0.14; g.fillStyle = renk; g.fill(); g.globalAlpha = 1;
    });
  }
  const bulAlan = (o, yollar) => { for (const y of yollar) { let v = o; for (const p of y.split(".")) v = v?.[p]; if (typeof v === "number") return v; } return null; };
  const topla = (o, a) => { let s = 0, var_ = false; if (o && typeof o === "object") for (const v of Object.values(o)) if (v && typeof v[a] === "number") { s += v[a]; var_ = true; } return var_ ? s : null; };

  // ------------------------------------------------------------ olay işleyiciler (canlı ve oynatma ortak)
  function realtime(d) {
    const arc = bulAlan(d, ["zfs.arc_size", "memory.arc_size", "zfs.arc.size"]);
    // isabet: (veri + meta veri isabeti) / toplam talep; yoksa TrueNAS'ın hazır yüzdesi
    const erisim = bulAlan(d, ["zfs.demand_accesses_per_second"]);
    let hit = erisim ? (100 * ((bulAlan(d, ["zfs.demand_data_hits_per_second"]) || 0) + (bulAlan(d, ["zfs.demand_metadata_hits_per_second"]) || 0))) / erisim : null;
    if (hit !== null) hit = Math.min(100, hit);
    if (hit === null) hit = bulAlan(d, ["zfs.demand_data_hit_percentage"]);
    if (hit === null) { const o = bulAlan(d, ["zfs.cache_hit_ratio", "zfs.arc_hit_ratio", "zfs.hit_ratio"]); if (o !== null) hit = o <= 1 ? o * 100 : o; }
    const cpu = bulAlan(d, ["cpu.cpu.usage", "cpu.average.usage", "cpu.usage", "cpu.cpu"]);
    const r = bulAlan(d, ["disks.read_bytes"]) ?? topla(d.disks, "read_bytes") ?? 0;
    const w = bulAlan(d, ["disks.write_bytes"]) ?? topla(d.disks, "write_bytes") ?? 0;
    if (arc !== null) ui.arc.textContent = sayi(arc / 2 ** 30, 2);
    if (hit !== null) { ui.hit.textContent = sayi(hit, 1); it(seri.hit, hit); }
    if (cpu !== null) { ui.cpu.textContent = sayi(cpu, 0); it(seri.cpu, cpu); }
    if (!iostatVar) io(r, w);
    grafikler();
  }
  function grafikler() {
    if (!ui) return;
    cizCanvas(ui.cIo, [seri.r, seri.w], ["--s-mavi", "--s-bakir"]);
    cizCanvas(ui.cHit, [seri.hit], ["--s-turkuaz"], 100);
    cizCanvas(ui.cCpu, [seri.cpu], ["--s-gri"], 100);
  }
  window.addEventListener("tema", () => ui && grafikler());
  window.addEventListener("resize", () => ui && grafikler());
  let iostatVar = false;
  function io(r, w) {
    it(seri.r, r / 2 ** 20); it(seri.w, w / 2 ** 20);
    ui.io.textContent = `${sayi(r / 2 ** 20, 1)} / ${sayi(w / 2 ** 20, 1)} MiB/s`;
    grafikler();
  }
  function iostat(v) { iostatVar = true; io(v.okuma_bayt, v.yazma_bayt); }
  const HAVUZ_AD = { ONLINE: "Havuz sağlıklı", DEGRADED: "Disk eksik, veri okunuyor", FAULTED: "Havuz çalışmıyor", SUSPENDED: "Havuz durdu" };
  const YEREL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);      // canli_panel.py yalnız bu adreslerden sunar
  const yaprak = Kasa.yaprak;
  let sonHavuz = null;
  function havuz(p) {
    sonHavuz = p;
    ui.rozet.textContent = p.durum; ui.rozet.className = "durum-rozet " + p.durum;
    ui.alt.textContent = `${HAVUZ_AD[p.durum] || p.durum}. ${p.ad} havuzunda ${p.dolu ? fmt(p.dolu) : "?"} / ${p.boyut ? fmt(p.boyut) : "?"} dolu.`;
    const imza = JSON.stringify(p.topoloji);
    if (imza !== ui.imza) { ui.imza = imza; ui.topo.replaceChildren(Kasa.havuzdan(p.topoloji || {}, { boy: 206 })); }   // yalnız değişince yeniden çiz
    const s = p.tarama, ad = s && (s.function === "RESILVER" ? "Resilver" : "Scrub");
    if (s && s.function && s.state === "SCANNING") {
      const y = Math.min(100, s.percentage || 0);
      ui.tarama.replaceChildren(el("div", { class: "canvas-bas" }, el("span", {}, s.function === "RESILVER" ? "Resilver sürüyor: eksik bloklar yeniden yazılıyor" : "Scrub sürüyor: bütün bloklar denetleniyor"), el("b", {}, "%" + sayi(y, 1))),
        el("div", { class: "ilerleme", role: "progressbar", "aria-valuenow": Math.round(y), "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": ad }, el("div", { style: `width:${y}%` })));
    } else ui.tarama.replaceChildren(...(s && s.function ? [el("p", { class: "not" }, `Son tarama: ${ad}, ${s.state === "FINISHED" ? "tamamlandı" : "yarıda kaldı"}, ${s.errors ? sayi(s.errors, 0) + " onarılamayan hata" : "hata yok"}.`)] : []));
    gosteriGuncelle();
  }
  function olay(o) {
    ui.gunluk.prepend(el("div", {}, el("span", { class: "kucuk", style: "margin-right:10px" }, o.t), o.m));
    while (ui.gunluk.children.length > 60) ui.gunluk.lastChild.remove();
  }
  let baglanti = { bagli: true, mesgul: null, sokulen: [] };
  function durum(d) {
    baglanti = { ...d, sokulen: [].concat(d.sokulen || []) };
    $("canli-nokta").classList.toggle("acik", !!d.bagli);
    if (!d.bagli) uyar("TrueNAS'a ulaşılamıyor. Panel yeniden bağlanmayı deniyor; ekrandaki değerler son bilinenler."); else uyar("");
    gosteriGuncelle();
  }
  const uyar = (m) => ui.uyari.replaceChildren(...(m ? [el("div", { class: "bilgi uyar", style: "margin-bottom:16px" }, ikon("uyari"), el("div", {}, m))] : []));
  const ISLE = { realtime, havuz, olay, iostat, durum };

  // ------------------------------------------------------------ iskelet
  function iskelet(kap, mod) {
    sifirla();
    sonHavuz = null;
    ui = { rozet: el("div", { class: "durum-rozet" }, "—"), alt: el("p", {}, "Veri bekleniyor…"), topo: el("div", {}, el("div", { class: "bos-durum" }, "Veri bekleniyor…")), tarama: el("div"),
      gunluk: el("div", { class: "gunluk", style: "max-height:260px" }), arc: el("b", {}, "—"), hit: el("b", {}, "—"), cpu: el("b", {}, "—"), io: el("span", {}, "—"), ust: el("div", { style: "margin-bottom:20px" }), uyari: el("div"),
      cIo: el("canvas", { role: "img", "aria-label": "Son 90 saniyenin okuma ve yazma hızı" }), cHit: el("canvas", { role: "img", "aria-label": "Son 90 saniyenin ARC isabet oranı" }), cCpu: el("canvas", { role: "img", "aria-label": "Son 90 saniyenin işlemci kullanımı" }) };
    const deger = (d, birim) => el("span", {}, d, el("small", {}, birim));
    kap.replaceChildren(el("section", { class: "sahne bant" }, el("div", { class: "bas" }, el("h1", {}, mod === "canli" ? "Canlı izleme" : "Canlı izleme kaydı"), ui.rozet, ui.alt), ui.topo, ui.tarama), ui.uyari, ui.ust,
      el("div", { class: "canli-grafikler" },
        el("section", { class: "kart" }, el("div", { class: "canvas-bas" }, el("span", { class: "grafik-lejant", style: "margin:0" }, el("span", {}, el("i", { style: "background:var(--s-mavi)" }), "Okuma"), el("span", {}, el("i", { style: "background:var(--s-bakir)" }), "Yazma")), ui.io), ui.cIo),
        el("section", { class: "kart" }, el("div", { class: "canvas-bas" }, el("span", {}, "ARC isabeti"), deger(ui.hit, "%")), ui.cHit),
        el("section", { class: "kart" }, el("div", { class: "canvas-bas" }, el("span", {}, "İşlemci"), deger(ui.cpu, "%")), ui.cCpu)),
      el("section", { class: "kart" }, el("div", { class: "canvas-bas" }, el("h2", { style: "font-size:20px" }, "Olay günlüğü"), el("span", {}, "ARC boyutu ", deger(ui.arc, "GiB"))), ui.gunluk, el("p", { class: "not" }, "Grafikler son 90 saniyeyi gösterir.")));
  }

  // ------------------------------------------------------------ canlı mod ve disk gösterisi
  let gosteri = null;
  async function eylem(ad, veri = {}) {
    try {
      const y = await fetch("eylem/" + ad, { method: "POST", headers: { "X-B20": "1", "Content-Type": "application/json" }, body: JSON.stringify(veri) }), c = await y.json();
      bildir(c.mesaj, c.ok ? "iyi" : "kotu", 9000);
    } catch (h) { bildir("Panel yanıt vermedi. canli_panel.py penceresinin açık olduğundan emin olun.", "kotu", 9000); }
  }
  function gosteriGuncelle() {
    if (!gosteri) return;
    const G = gosteri, p = sonHavuz, veri = p ? (p.topoloji.data || []) : [], uygun = veri.filter((v) => v.cocuk.length).flatMap(yaprak), eksikler = veri.flatMap(yaprak).filter((x) => x.durum !== "ONLINE").map((x) => x.ad), eksik = eksikler.length, sinir = p?.dayanim ?? 1;
    const tarama = p?.tarama?.state === "SCANNING", hazir = p && baglanti.bagli && !baglanti.mesgul;
    // devreye giren sıcak yedek veri diski sayılmaz; sökülen disk listede "söküldü" diye durur
    const yedekler = new Set((p?.topoloji.spare || []).flatMap(yaprak).map((x) => x.guid));
    const diskler = uygun.filter((x) => !yedekler.has(x.guid)), adlar = diskler.filter((x) => x.durum === "ONLINE").map((x) => x.ad);
    const imza = diskler.map((x) => x.ad + x.durum).join();
    if (imza !== G.adlar) {
      const v = G.disk.value; G.adlar = imza;
      G.disk.replaceChildren(...diskler.map((x) => el("option", { value: x.ad, disabled: x.durum === "ONLINE" ? null : "" }, x.durum === "ONLINE" ? x.ad : `${x.ad} (söküldü)`)));
      G.disk.value = diskler.some((x) => x.ad === v) ? v : adlar[0] || "";
    }
    G.disk.disabled = !(hazir && adlar.length);
    G.sok.disabled = !(hazir && adlar.length && eksik < sinir && !tarama && (p.durum === "ONLINE" || p.durum === "DEGRADED"));
    const adi = eksikler.join(" ve ");
    G.aciklama.textContent = eksik && eksik >= sinir ? `${adi} sökülü, sınır bu. Bir disk daha giderse veri kaybolur. Önce geri takın.` : tarama ? "Tarama sürüyor. Bitince disk sökebilirsiniz."
      : eksik ? `${adi} sökülü, veri okunuyor. Bir disk daha sökebilirsiniz.` : sinir > 1 ? `Listeden disk seçin. Bu havuz aynı anda ${sinir} disk kaybına dayanır.` : "Listeden bir disk seçin, sunucu çalışırken çıkarılsın.";
    G.geri.disabled = !(hazir && baglanti.sokulen.length);
    G.geri.textContent = baglanti.sokulen.length > 1 ? "Hepsini geri tak" : "Geri tak";
    G.yeni.disabled = !(hazir && eksik);
    G.scrub.disabled = !(hazir && !tarama);
    const AD = { sok: "Disk sökülüyor…", geritak: "Disk takılıyor…", degistir: "Yeni disk hazırlanıyor…", scrub: "Scrub başlatılıyor…" };
    G.not.textContent = baglanti.mesgul ? AD[baglanti.mesgul] || "" : eksik ? `${adi} eksik. ${eksik < sinir ? "İkinci bir disk sökebilir, geri takabilir ya da yeni diskle değiştirebilirsiniz." : "Sıradaki adım: geri takın ya da yeni diskle değiştirin."}` : tarama ? "Tarama sürüyor; bitince yeni adıma geçebilirsiniz." : "Havuz sağlam, gösteri 1. adımdan başlayabilir.";
  }
  function canli(kap) {
    iskelet(kap, "canli");
    const G = gosteri = { adlar: "", disk: el("select", { "aria-label": "Sökülecek disk" }), not: el("p", { class: "not", "aria-live": "polite" }), aciklama: el("p") };
    G.sok = dugme("Diski sök", async () => {
      const d = G.disk.value;
      if (await onayla(`${d} sökülsün mü?`, [`<b>${kacis(d)}</b>, <b>${kacis(sonHavuz.ad)}</b> havuzu çalışırken sanal makineden çıkarılacak. Veri okunmaya devam eder, ama disk geri takılana kadar havuzun koruması azalır.`, ...(sonHavuz.durum === "DEGRADED" ? ["Havuzda zaten sökülü disk var. Bu diskten sonra panel başka disk söktürmez."] : []), "Disk dosyası silinmez; aynı ekrandan geri takabilirsiniz."], "Diski sök", true)) eylem("sok", { disk: d });
    }, { sinif: "tehlike", simge: "sok" });
    G.geri = dugme("Geri tak", () => eylem("geritak"), { sinif: "birincil" });
    G.yeni = dugme("Yeni diskle değiştir", async () => { if (await onayla("Yeni diskle değiştirilsin mi?", ["Boş bir sanal disk oluşturulup takılacak ve eksik diskin yerine geçecek. Eski diskin dosyası silinmez, ama artık havuza ait olmaz."], "Değiştir")) eylem("degistir"); });
    G.scrub = dugme("Scrub başlat", () => eylem("scrub"));
    const adim = (no, b, a, ...d) => el("div", {}, el("h3", {}, `${no}. ${b}`), typeof a === "string" ? el("p", {}, a) : a, el("div", { class: "dugmeler" }, ...d));
    ui.ust.append(el("section", { class: "kart" }, el("h2", {}, "Disk arızası gösterisi"), el("p", { class: "kart-alt" }, "Çalışan sunucudan gerçekten disk sökülür. Adımlar sırayla açılır."),
      el("div", { class: "gosteri" }, adim(1, "Diski sökün", G.aciklama, G.disk, G.sok),
        adim(2, "İzleyin", "Havuz DEGRADED olur, dosyalar açılmaya devam eder."),
        adim(3, "Onarın", "Aynı diski geri takın ya da yerine boş disk koyun.", G.geri, G.yeni),
        adim(4, "Denetleyin", "Scrub bütün blokları okuyup doğrular.", G.scrub)), G.not));
    gosteriGuncelle();
    for (const t of Object.keys(ISLE)) kaynak.addEventListener(t, (e) => { anT = saat(); ISLE[t](JSON.parse(e.data)); });
    kaynak.onerror = () => { baglanti = { ...baglanti, bagli: false }; durum(baglanti); uyar("Panelle bağlantı koptu. canli_panel.py penceresi kapandıysa yeniden açın; sayfa kendiliğinden bağlanır."); };
    kaynak.onopen = () => { ui.gunluk.replaceChildren(); durum({ ...baglanti, bagli: true }); };
  }

  // ------------------------------------------------------------ oynatma modu
  function oynat(kap) {
    const K = B20.canli_kayit, sure = K.at(-1).t;
    iskelet(kap, "kayit");
    const kaydir = el("input", { type: "range", min: 0, max: Math.ceil(sure * 10), value: 0, "aria-label": "Kayıtta konum" }), zaman = el("b", { style: "min-width:92px" });
    const oynatDugme = dugme("", () => { if (!calisiyor && t >= sure) uygula(0); calisiyor = !calisiyor; simge(); }, { sinif: "birincil" });
    const hiz = el("select", {}, ...[1, 2, 4, 8].map((h) => el("option", { value: h, selected: h === 2 ? "" : null }, h + "×")));
    let t = 0, i = 0, calisiyor = true, son = performance.now();
    const simge = () => { oynatDugme.innerHTML = ikonHtml(calisiyor ? "duraklat" : t >= sure ? "yenile" : "oynat") + (calisiyor ? "Duraklat" : t >= sure ? "Baştan oynat" : "Oynat"); };
    const uygula = (hedef) => {                       // hedef ana kadar olan kayıtları baştan işle
      sifirla(); ui.gunluk.replaceChildren(); i = 0;
      while (i < K.length && K[i].t <= hedef) { anT = K[i].t; ISLE[K[i].tur](K[i].veri); i++; }
      t = hedef; kaydir.value = Math.round(t * 10); simge();
    };
    const adim = (simdi) => {
      const dt = (simdi - son) / 1000; son = simdi;
      if (calisiyor && $("s-canli").classList.contains("aktif")) {
        t = Math.min(sure, t + dt * +hiz.value);
        while (i < K.length && K[i].t <= t) { anT = K[i].t; ISLE[K[i].tur](K[i].veri); i++; }
        if (t >= sure) { calisiyor = false; simge(); }
        kaydir.value = Math.round(t * 10);
      }
      zaman.textContent = `${sayi(t, 0)} / ${sayi(sure, 0)} s`;
      oynatma = requestAnimationFrame(adim);
    };
    kaydir.oninput = () => uygula(kaydir.value / 10);
    const AN = [[/^İş yükü/, "Yazma yükü"], [/^Okuma: 1/, "Dosya okuma"], [/^Arıza/, "Disk arızası"], [/^Onarım/, "Diskin dönüşü"], [/^Resilver tam/, "Resilver bitti"], [/^Scrub baş/, "Scrub"]];
    const olaylar = AN.map(([re, ad]) => ({ ad, k: K.find((x) => x.tur === "olay" && re.test(x.veri.m)) })).filter((x) => x.k);
    ui.ust.append(el("div", { class: "bilgi", style: "margin-bottom:16px" }, ikon("bilgi"), el("div", {},
      el("p", { html: `Sunucuya bağlantı yok; <b>gerçek bir oturumun kaydı</b> oynuyor${K[0].zaman ? " (" + kacis(K[0].zaman) + ")" : ""}. Kayıtta bir disk arızalanıyor, geri dönüyor, resilver ve scrub çalışıyor.` }),
      el("p", { style: "margin-top:6px" }, "Canlı izlemek için sanal makine açıkken ", el("code", {}, "py lab/api/canli_panel.py"), " çalıştırın ve ", el("a", { href: "http://127.0.0.1:8020/#canli" }, "127.0.0.1:8020"), " adresini açın."),
      YEREL ? el("div", { style: "margin-top:10px" }, dugme("Yeniden bağlan", () => { cancelAnimationFrame(oynatma); ciz(kap); }, { simge: "yenile" })) : null)),
    el("section", { class: "kart" }, el("div", { class: "oynatici" }, oynatDugme, kaydir, zaman, el("label", { class: "kucuk" }, "Hız ", hiz)),
      el("div", { class: "isaretler" }, ...olaylar.map((o) => el("button", { type: "button", title: o.k.veri.m, onclick: () => uygula(o.k.t) }, `${sayi(o.k.t, 0)} s · ${o.ad}`)))));
    simge();
    cancelAnimationFrame(oynatma);
    oynatma = requestAnimationFrame((s) => { son = s; adim(s); });
  }

  function yedek(kap) {
    if (B20 && B20.canli_kayit && B20.canli_kayit.length) return oynat(kap);
    kap.replaceChildren(el("div", { class: "baslik-blok" }, el("div", {}, el("h1", {}, "Canlı izleme"))),
      el("div", { class: "bilgi" }, ikon("bilgi"), el("div", {}, "Sunucuya bağlantı yok ve kayıtlı oturum bulunamadı. Sanal makine açıkken py lab/api/canli_panel.py çalıştırıp http://127.0.0.1:8020 adresini açın.")));
  }

  function ciz(kap) {
    if (!YEREL) return yedek(kap);                   // dosyadan ya da yayındaki siteden açıldıysa panel yoktur
    // canli_panel.py üzerinden sunuluyorsa SSE akışını dene; sunucu yoksa kayda dön
    let acildi = false;
    kaynak = new EventSource("akis");
    kaynak.onopen = () => { if (!acildi) { acildi = true; canli(kap); $("canli-nokta").classList.add("acik"); } };
    kaynak.onerror = () => { if (!acildi) { acildi = true; kaynak.close(); kaynak = null; yedek(kap); } };
  }
  return { ciz };
})();
