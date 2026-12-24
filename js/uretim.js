// Üretim sunucusu: API ile kurulan kalıcı havuzlar, veri kümeleri, koruma görevleri ve her kararın dayandığı deney
"use strict";
const UretimSayfa = (() => {
  const AMAC = { tank: "Kök veri kümesi", "tank/paylasim": "SMB dosya paylaşımı", "tank/ekip": "SMB ekip paylaşımı, 5 GiB kota", "tank/arsiv": "Arşiv", "tank/gizli": "Şifreli belgeler", yedek: "Replikasyon hedefi" };
  const KARAR = [
    ["RAIDZ2, altı disk", "İki disk kaybında verinin tamamı doğru; ham alanın %64'ü kullanılabilir", ["E01", "E07", "E08"]],
    ["Sıcak yedek disk", "Arızada yeniden yapılandırma beklemeden başlar", ["E08"]],
    ["Varsayılan lz4, arşivde zstd", "lz4 neredeyse bedava; zstd-3 günlük dosyalarını 6,4 kat küçültüyor", ["E02"]],
    ["Arşivde recordsize 1M", "Büyük sıralı dosyalarda en az ek yük", ["E03", "E01"]],
    ["Ayrı SLOG aygıtı", "fsync'li yazmalar havuzu bekletmez; sync=disabled kullanılmıyor", ["E05", "E11"]],
    ["AES-256-GCM şifreleme", "CCM'nin yaklaşık iki katı okuma hızı", ["E09"]],
    ["Saatlik snapshot, iki hafta saklama", "Fidye saldırısından 0,12 saniyede dönüş", ["E06"]],
    ["İkinci havuza replikasyon", "Yalnızca değişen bloklar gider, bütünlüğü doğrulanır", ["E09"]],
    ["Haftalık scrub", "Sessiz bozulmayı dosya okunmadan önce bulur ve onarır", ["E07"]],
    ["Dedup kapalı", "Kayıt başına 191 bayt RAM ister; blok klonlama yeterli", ["E10"]],
  ];
  // API'den okunan iki havuzu tek kasada göster: tank'ın veri diskleri büyük yuvada, gerisi yanda
  function kasa(havuzlar) {
    const [t, y] = havuzlar, yan = Object.entries(t.topoloji).filter(([b]) => b !== "data").flatMap(([b, vs]) => vs.flatMap((v) => v.disk.map((ad) => ({ ad, durum: "ONLINE", alt: Kasa.BOLUM[b] || b }))));
    if (y) yan.push(...y.topoloji.data.flatMap((v) => v.disk.map((ad) => ({ ad, durum: "ONLINE", alt: `${y.ad} havuzu` }))));
    return Kasa.ciz({ ad: `${t.ad} havuzu`, alt: t.topoloji.data.map((v) => v.tur).join(" + "), diskler: t.topoloji.data.flatMap((v) => v.disk.map((ad) => ({ ad, durum: "ONLINE" }))) }, yan, { boy: 190 });
  }

  function ciz(kap) {
    const U = B20 && B20.uretim && B20.uretim.uretim_yapilandirma;
    kap.append(el("section", { class: "sahne bant" }, el("div", { class: "bas" }, el("h1", {}, "Üretim sunucusu"), el("p", {}, "Deneylerin önerdiği ayarlarla kurulan kalıcı sunucu. Değerler kurulumdan sonra TrueNAS API'sinden okundu.")), U ? kasa(U.havuzlar) : null));
    if (!U) { kap.append(el("div", { class: "kart bos-durum" }, "results/raw/uretim_yapilandirma.json bulunamadı.")); return; }
    const rep = B20.uretim.uretim_replikasyon_testi || {};
    kap.append(el("section", {}, el("div", { class: "bolum-bas" }, el("h2", {}, "Neden bu ayarlar?"), el("p", {}, "Her karar bir ölçüme dayanıyor")),
      ...KARAR.map(([k, n, ds]) => el("div", { class: "karar" }, el("b", {}, k), el("span", {}, n), el("div", { class: "etiket-sira" }, ...ds.map(deneyEtiket))))));
    kap.append(el("section", { class: "bolum" }, el("div", { class: "bolum-bas" }, el("h2", {}, "Veri nasıl korunuyor?")),
      el("div", { class: "akis" },
        el("div", { class: "dugum" }, el("b", {}, "tank/paylasim"), el("span", {}, "kullanıcıların SMB klasörü")), el("div", { class: "ok" }, "her saat"),
        el("div", { class: "dugum" }, el("b", {}, "Snapshot"), el("span", {}, "iki hafta saklanır")), el("div", { class: "ok" }, "her saat"),
        el("div", { class: "dugum" }, el("b", {}, "yedek havuzu"), el("span", {}, "yalnızca değişen bloklar gönderilir"))),
      el("p", { class: "not" }, `Kurulumda sınandı: replikasyon ${sayi(rep.replikasyon_sure_s || 0, 0)} saniyede bitti ve snapshot hedef havuzda doğrulandı. Ayrıca her pazar 00:00'da scrub çalışır.`)));
    kap.append(el("section", { class: "bolum" }, el("div", { class: "bolum-bas" }, el("h2", {}, "Veri kümeleri"), el("p", {}, "SMB paylaşımları: " + U.smb.join(", "))),
      veriTablosu({ basliklar: ["Veri kümesi", "Amaç", "Sıkıştırma", "recordsize", "Şifreleme", "Kullanılan"], satirlar: U.veri_kumeleri.map((v) => [v.ad, AMAC[v.ad] || "—", v.sikistirma.toLowerCase(), v.recordsize, v.sifreleme ? "AES-256-GCM" : "yok", v.kullanilan.replace(".", ",")]) })));
    const kod = B20.betikler["lab/api/uretim_havuzu.py"];
    if (kod) kap.append(el("div", { class: "bolum" }, el("details", { class: "kart" }, el("summary", {}, "Sunucuyu kuran betik", el("span", {}, "lab/api/uretim_havuzu.py")), el("div", {}, el("div", { class: "kod-kap" }, el("pre", { html: kodGoster(kod, "py") }))))));
  }
  return { ciz };
})();
