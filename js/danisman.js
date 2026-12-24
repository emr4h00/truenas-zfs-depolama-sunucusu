// Yapılandırma danışmanı: ölçülen E01/E02/E03 verileriyle düzen, sıkıştırma ve recordsize önerisi + hazır komutlar
"use strict";
const DanismanSayfa = (() => {
  const TOPO = { stripe4: "Stripe ×4", mirror2: "Mirror ×2", raid10_4: "RAID10 2×2", raidz1_4: "RAIDZ1 ×4", raidz2_6: "RAIDZ2 ×6", raidz3_8: "RAIDZ3 ×8", draid2_8: "dRAID2 ×8" };
  const DISK = { stripe4: 4, mirror2: 2, raid10_4: 4, raidz1_4: 4, raidz2_6: 6, raidz3_8: 8, draid2_8: 8 };
  const KOMUT = { stripe4: "sdb sdc sdd sde", mirror2: "mirror sdb sdc", raid10_4: "mirror sdb sdc mirror sdd sde", raidz1_4: "raidz1 sdb sdc sdd sde", raidz2_6: "raidz2 sdb sdc sdd sde sdf sdg", raidz3_8: "raidz3 sdb sdc sdd sde sdf sdg sdh sdi", draid2_8: "draid2 sdb sdc sdd sde sdf sdg sdh sdi" };
  const d = (kod) => B20.deneyler.find((x) => x.kod === kod);
  const bul = (rs, k) => rs.find((r) => Object.entries(k).every(([a, b]) => r[a] === b));
  const secim = {};                                  // {duzen, sikistirma, recordsize}: sağdaki özet bunu gösterir
  let ozetCiz = () => {};

  const kartBas = (no, baslik, alt, kod) => el("div", { class: "adim-bas" }, el("div", {}, el("h2", {}, `${no}. ${baslik}`), el("p", { class: "kucuk" }, alt)), deneyEtiket(kod));

  // ------------------------------------------------------------ 1) disk düzeni
  function duzen() {
    const R = d("E01").kayitlar, CV = (B20.ozet.e12.cv_medyan || 0) / 100;
    const T = Object.keys(TOPO).map((t) => {
      const k = bul(R.filter((r) => r.verim !== undefined), { topoloji: t });
      const m = (test, alan) => bul(R.filter((r) => r[alan] !== undefined), { topoloji: t, test })?.[alan] || 0;
      // 4K kayıtta yer verimi: ölçülen ek yükün tersi. Stripe ve RAID10'da parite/doldurma yok → mirror ile aynı.
      const ek = bul(R.filter((r) => r.ek_yuk !== undefined), { topoloji: t, recordsize: "4K" }) || bul(R.filter((r) => r.ek_yuk !== undefined), { topoloji: "mirror2", recordsize: "4K" });
      return { t, ad: TOPO[t], disk: DISK[t], tol: k.hata_toleransi, verim: k.verim, kap: k.kullanilabilir_gib,
        m: { kapasite: k.verim, tolerans: k.hata_toleransi, kucuk: 1 / ek.ek_yuk, sokuma: m("sirali_okuma", "okuma_MiBps"), syazma: m("sirali_yazma", "yazma_MiBps"), rokuma: m("rastgele_okuma_16k", "okuma_iops"), ryazma: m("rastgele_yazma_16k", "yazma_iops") } };
    });
    const OLCUT = [["kapasite", "Kullanılabilir alan"], ["tolerans", "Disk kaybına dayanma"], ["kucuk", "Küçük bloklarda verim"], ["sokuma", "Sıralı okuma"], ["syazma", "Sıralı yazma"], ["rokuma", "Rastgele okuma"], ["ryazma", "Rastgele yazma"]];
    const HIZ = ["sokuma", "syazma", "rokuma", "ryazma"];       // E12'ye göre belirsizliği yüksek ölçütler
    const HAZIR = {
      "Dosya paylaşımı": { a: { kapasite: 5, tolerans: 4, kucuk: 0, sokuma: 3, syazma: 2, rokuma: 1, ryazma: 1 }, min: 2 },
      "Sanal makine, veritabanı": { a: { kapasite: 0, tolerans: 1, kucuk: 5, sokuma: 0, syazma: 0, rokuma: 3, ryazma: 3 }, min: 1 },
      "Yedekleme hedefi": { a: { kapasite: 5, tolerans: 3, kucuk: 0, sokuma: 1, syazma: 3, rokuma: 0, ryazma: 0 }, min: 1 },
      "En yüksek güvenlik": { a: { kapasite: 2, tolerans: 5, kucuk: 0, sokuma: 1, syazma: 1, rokuma: 1, ryazma: 1 }, min: 3 },
    };
    const ilk = Object.values(HAZIR)[0];
    let agirlik = { ...ilk.a }, minTol = ilk.min;
    const enb = Object.fromEntries(OLCUT.map(([k]) => [k, Math.max(...T.map((x) => x.m[k])) || 1]));
    const sira = el("div", { class: "siralama" }), oneri = el("div", { class: "oneri" }), ayar = el("div"), kaydirici = {};
    for (const [k, ad] of OLCUT) {
      const r = el("input", { type: "range", min: 0, max: 5, step: 1, value: agirlik[k], "aria-label": ad + " önemi" }), b = el("b", {}, "");
      r.oninput = () => { agirlik[k] = +r.value; hesapla(); };
      kaydirici[k] = [r, b]; ayar.append(el("label", { class: "agirlik" }, el("span", {}, ad), r, b));
    }
    const tolDugme = [0, 1, 2, 3].map((t) => dugme(t === 0 ? "Şart değil" : `En az ${t}`, () => { minTol = t; hesapla(); }));
    function hesapla() {
      tolDugme.forEach((b, i) => { b.classList.toggle("aktif", i === minTol); b.setAttribute("aria-pressed", i === minTol); });
      for (const [k] of OLCUT) { kaydirici[k][0].value = agirlik[k]; kaydirici[k][1].textContent = agirlik[k] ? agirlik[k] + "/5" : "yok"; }
      const top = Object.values(agirlik).reduce((a, b) => a + b, 0) || 1, n = (x, k) => x.m[k] / enb[k];
      const puan = T.map((x) => ({ ...x, ok: x.tol >= minTol, p: (100 * OLCUT.reduce((a, [k]) => a + agirlik[k] * n(x, k), 0)) / top })).sort((a, b) => b.ok - a.ok || b.p - a.p);
      const en = puan[0];
      // Hız ölçümlerinin tekrarlar arası değişkenliği (E12 medyan CV) puana taşınır; bu paydan küçük fark "eşdeğer" sayılır
      const pay = (100 * CV * Math.hypot(...HIZ.map((k) => agirlik[k] * n(en, k)))) / top;
      const es = puan.filter((x) => x.ok && x.p >= en.p - pay);
      const secilen = es.slice().sort((a, b) => a.disk - b.disk || b.p - a.p)[0];
      sira.replaceChildren(...puan.map((x) => el("div", { class: "sira" + (!x.ok ? " elendi" : x === secilen ? " es secilen" : es.includes(x) ? " es" : "") },
        el("div", { class: "ad" }, x.ad), el("div", { class: "bar" }, el("i", { style: `width:${x.p.toFixed(1)}%` })), el("div", { class: "p" }, sayi(x.p, 0)), el("div", { class: "n" }, !x.ok ? "koşul dışı" : x === secilen ? "öneri" : es.includes(x) ? "eşdeğer" : ""))));
      oneri.replaceChildren(el("b", { class: "ne" }, `Öneri: ${secilen.ad}`),
        el("p", {}, `${secilen.tol ? secilen.tol + " disk kaybına dayanır" : "Disk kaybına dayanmaz; yalnızca geçici veri için"}. Ham alanın %${sayi(secilen.verim * 100, 0)} kadarı kullanılabilir.`),
        el("p", { class: "kucuk", style: "margin-top:6px" }, es.length > 1
          ? `Puanların ölçüm belirsizliği yaklaşık ±${sayi(pay, 0)}. Bu aralıkta kalan ${es.length} düzen eşdeğer sayıldı ve en az diskle kurulan seçildi.`
          : `Puanların ölçüm belirsizliği yaklaşık ±${sayi(pay, 0)}; ikinci sıradaki düzen bu aralığın dışında.`));
      secim.duzen = secilen; ozetCiz();
    }
    const hazir = secici(Object.keys(HAZIR).map((ad) => [ad, () => { agirlik = { ...HAZIR[ad].a }; minTol = HAZIR[ad].min; hesapla(); }]), null);
    return el("section", { class: "kart" }, kartBas(1, "Disk düzeni", "Sunucuyu ne için kullanacaksınız?", "E01"),
      el("div", { style: "margin-bottom:16px" }, hazir), sira, oneri,
      el("details", { style: "margin-top:14px" }, el("summary", { style: "cursor:pointer;color:var(--mavi);font-weight:600" }, "Öncelikleri kendim ayarlayayım"),
        el("div", { class: "form-satir", style: "margin:14px 0" }, el("span", {}, "Dayanması gereken disk kaybı"), el("div", { class: "secici" }, ...tolDugme)), ayar,
        el("p", { class: "not" }, "Puan, her ölçütün en iyi düzene oranının ağırlıklı ortalamasıdır. Değerler E01'de 10 GiB'lık sanal disklerle ölçüldü. Kullanılabilir alan ve dayanıklılık düzenin yapısından gelir; hızlar ise donanıma göre değişir.")));
  }

  // ------------------------------------------------------------ 2) sıkıştırma
  function sikistirma() {
    const R = d("E02").kayitlar, A = ["off", "lz4", "zle", "gzip-1", "gzip-6", "gzip-9", "zstd-1", "zstd-3", "zstd-9", "zstd-19"];
    const V = [["metin", "Metin, kaynak kod", 25], ["ikili", "Programlar", 15], ["gunluk", "Sunucu günlükleri", 30], ["rastgele", "Medya, şifreli dosya", 30]];
    const pay = Object.fromEntries(V.map(([k, , p]) => [k, p]));
    let butce = 1;                                  // lz4'ün CPU maliyetinin en çok kaç katı kabul ediliyor
    const boyut = el("input", { type: "number", value: 10, min: 0.1, step: 1 }), grafik = el("div"), oneri = el("div", { class: "oneri" }), kayd = el("div");
    const etiketler = {};
    for (const [k, ad] of V) {
      const r = el("input", { type: "range", min: 0, max: 100, step: 5, value: pay[k], "aria-label": ad + " payı" }), b = el("b");
      r.oninput = () => { pay[k] = +r.value; hesapla(); };
      etiketler[k] = b; kayd.append(el("label", { class: "agirlik" }, el("span", {}, ad), r, b));
    }
    boyut.oninput = () => hesapla();
    function hesapla() {
      const top = Object.values(pay).reduce((a, b) => a + b, 0) || 1, TiB = Math.max(0, parseFloat(boyut.value) || 0);
      for (const [k] of V) etiketler[k].textContent = "%" + sayi((100 * pay[k]) / top, 0);     // toplam her zaman %100
      const sonuc = A.map((a) => {
        let yer = 0, cpu = 0;
        for (const [v] of V) { const r = bul(R, { algoritma: a, veri: v }), s = pay[v] / top; yer += (TiB * s) / r.oran; cpu += ((s * r.yazma_cpu_s) / r.boyut_mib) * 1024; }
        return { a, yer, cpu };
      });
      const lz4 = sonuc.find((x) => x.a === "lz4"), sinir = lz4.cpu * butce * 1.001;
      const aday = sonuc.filter((x) => x.cpu <= sinir).sort((x, y) => x.yer - y.yer)[0];
      Grafik.cubuk(grafik, { kategoriler: A, yatay: true, yukseklik: 330, solBosluk: 74, seriler: [{ ad: "Diskte kaplanan", degerler: sonuc.map((x) => x.yer) }],
        renkFn: (k) => (A[k] === aday.a ? "var(--s-mavi)" : sonuc[k].cpu > sinir ? "var(--s-gri)" : "var(--s-m1)"), bicim: (v) => sayi(v, 2) + " TiB",
        ipucuEk: (k) => [["", "Kazanç", sayi(TiB / sonuc[k].yer, 2) + "×"], ["", "İşlemci", sayi(sonuc[k].cpu, 1) + " CPU-sn/GiB"]] });
      oneri.replaceChildren(el("b", { class: "ne" }, `Öneri: compression=${aday.a}`),
        el("p", {}, `${sayi(TiB, 1)} TiB veri yaklaşık ${sayi(aday.yer, 2)} TiB yer kaplar (${sayi(TiB / aday.yer || 1, 2)} kat). İşlemci maliyeti ${sayi(aday.cpu, 1)} CPU-sn/GiB; lz4'te ${sayi(lz4.cpu, 1)}.`),
        el("p", { class: "kucuk", style: "margin-top:6px" }, "Gri çubuklar, seçtiğiniz işlemci sınırını aşan algoritmalar."));
      secim.sikistirma = aday; ozetCiz();
    }
    let kurulu = false;
    const oncelik = secici([["Genel kullanım", 1], ["Dengeli", 3], ["Arşiv", 4]].map(([ad, b]) => [ad, () => { butce = b; if (kurulu) hesapla(); }]), null);
    const kart = el("section", { class: "kart" }, kartBas(2, "Sıkıştırma", "Genel kullanımda işlemci sınırı lz4 kadar, dengelide 3 katı, arşivde 4 katı.", "E02"),
      el("div", { class: "form-satir" }, oncelik, el("label", {}, "Toplam veri", boyut, "TiB")),
      el("div", { class: "izgara i2", style: "gap:28px" }, el("div", {}, el("p", { class: "kucuk", style: "margin-bottom:8px" }, "Veri karışımı"), kayd), grafik), oneri);
    kurulu = true;
    requestAnimationFrame(hesapla);                 // grafik genişliği için sayfaya eklenmesini bekle
    return kart;
  }

  // ------------------------------------------------------------ 3) recordsize
  function kayitBoyutu() {
    const R = d("E03").kayitlar, RS = ["4K", "16K", "128K", "1M"], g = (r, t, a) => bul(R, { recordsize: r, test: t })?.[a];
    const IS = [
      ["Karışık dosya paylaşımı", "128K", "ZFS varsayılanı. Küçük dosyalar zaten kendi boyutunda saklanır, büyük dosyalar akıcı okunur."],
      ["Veritabanı", "16K", "Küçük rastgele yazmalarda gereksiz yazmayı azaltır. Veritabanının sayfa boyutuna (8–16 KiB) eşitleyin."],
      ["Sanal makine diski", "16K", "Konuk sistem 4–16 KiB'lık bloklarla yazar. zvol kullanıyorsanız karşılığı volblocksize=16K."],
      ["Medya, yedek, arşiv", "1M", "Büyük dosyalarda meta veri ve parite ek yükü en düşüktür; sıkıştırma da daha verimlidir."],
    ];
    const kap = el("div");
    const goster = ([, rs, neden]) => {
      kap.replaceChildren(veriTablosu({ basliklar: ["recordsize", "4K rastgele yazma", "4K rastgele okuma", "1M sıralı okuma", "Yazma büyütmesi"],
        satirlar: RS.map((r) => [r === rs ? { v: r + " (öneri)", s: "iyi" } : r, sayi(g(r, "rastgele_yazma_4k", "yazma_iops"), 0) + " IOPS", sayi(g(r, "rastgele_okuma_4k", "okuma_iops"), 0) + " IOPS", sayi(g(r, "sirali_okuma_1M", "okuma_MiBps"), 0) + " MiB/s", sayi(g(r, "rastgele_yazma_4k", "yazma_buyutme"), 1) + "×"]) }),
      el("div", { class: "oneri" }, el("b", { class: "ne" }, `Öneri: recordsize=${rs}`), el("p", {}, neden)));
      secim.recordsize = rs; ozetCiz();
    };
    return el("section", { class: "kart" }, kartBas(3, "Kayıt boyutu (recordsize)", "En çok hangi tür dosya tutulacak?", "E03"), el("div", { style: "margin-bottom:16px" }, secici(IS.map((x) => [x[0], () => goster(x)]), null)), kap);
  }

  function ozet() {
    const liste = el("div", { class: "ozet-liste" }), pre = el("pre", { class: "gunluk-pre" });
    let metin = "";
    ozetCiz = () => {
      const { duzen: z, sikistirma: s, recordsize: r } = secim;
      if (!z || !s || !r) return;
      liste.replaceChildren(...[["Disk düzeni", `${z.ad}, ${z.tol} disk kaybına dayanır`], ["Sıkıştırma", `${s.a}`], ["Kayıt boyutu", r]].map(([a, b]) => el("div", {}, el("span", {}, a), el("b", {}, b))));
      metin = `zpool create -o ashift=12 tank \\\n  ${KOMUT[z.t]}\nzfs create \\\n  -o compression=${s.a} \\\n  -o recordsize=${r} \\\n  tank/veri`;
      pre.innerHTML = metin.split("\n").map((x) => `<span class="sat">${kacis(x)}</span>`).join("");
    };
    return el("aside", {}, el("div", { class: "kart" }, el("h2", {}, "Sizin yapılandırmanız"), liste, el("div", { class: "kod-kap" }, pre),
      el("div", { style: "margin-top:12px" }, dugme("Komutları kopyala", () => kopyala(metin), { simge: "kopya" })),
      el("p", { class: "not" }, "Disk adları örnektir. TrueNAS'ta havuzu web arayüzünden kurun; komutlar ayarların karşılığını gösterir.")));
  }

  function ciz(kap) {
    if (!B20) return;
    kap.append(el("div", { class: "baslik-blok" }, el("div", {}, el("h1", {}, "Yapılandırma danışmanı"), el("p", {}, "Üç soruyu yanıtlayın, sunucu ayarınız çıksın. Öneriler tahmine değil, bu projede ölçülen değerlere dayanır."))));
    const yan = ozet();                               // önce özet: hesaplar ona yazar
    kap.append(el("div", { class: "danisman" }, el("div", {}, duzen(), sikistirma(), kayitBoyutu()), yan));
    kap.append(el("div", { class: "bolum" }, el("details", { class: "kart" }, el("summary", {}, "Bütün tasarım önerileri", el("span", {}, "dayandıkları deneylerle")), el("div", { class: "metin genis", html: B20.metinler.ONERILER }))));
  }
  return { ciz };
})();
