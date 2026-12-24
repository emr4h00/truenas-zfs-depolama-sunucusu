// Deney gezgini: liste görünümü + her deney için etkileşimli grafikler, tablolar, yorum,
// konsol günlüğü, ham veri ve betik kaynağı. Bütün grafikler ham JSONL kayıtlarından çizilir.
"use strict";
const DeneySayfa = (() => {
  const C = Object.fromEntries(["mavi", "bakir", "turkuaz", "gri", "m1", "m2", "m3", "yesil", "sari", "kirmizi"].map((a) => [a, `var(--s-${a})`]));
  const TOPO = { stripe4: "Stripe ×4", mirror2: "Mirror ×2", raid10_4: "RAID10 2×2", raidz1_4: "RAIDZ1 ×4", raidz2_6: "RAIDZ2 ×6", raidz3_8: "RAIDZ3 ×8", draid2_8: "dRAID2 ×8" };
  const TOL_RENK = { 0: C.gri, 1: C.m1, 2: C.m2, 3: C.m3 };
  const VERI_AD = { metin: "Metin / kaynak kod", ikili: "Çalıştırılabilir", gunluk: "Sunucu günlüğü", rastgele: "Rastgele (şifreli/medya)" };
  const metrikli = (d, alan) => (d.kayitlar || []).filter((r) => r[alan] !== undefined && r[alan] !== null);
  const bul = (rs, k) => rs.find((r) => Object.entries(k).every(([a, b]) => r[a] === b));
  const f = (v, b) => sayi(v, b);
  let bekleyen = [];

  // ------------------------------------------------------------ panel: başlık + seçici + grafik + not
  function panel(baslik, secenekler, not, ek) {
    const grafik = el("div");
    const ust = el("div", { class: "panel-ust" }, el("h3", {}, baslik));
    const kart = el("div", { class: "kart" }, ust, ek || null, grafik, not ? el("p", { class: "not", html: not }) : null);
    bekleyen.push(() => {
      if (secenekler.length > 1) ust.append(secici(secenekler, grafik));
      else secenekler[0][1](grafik);
    });
    return kart;
  }
  const adimlar = (liste) => el("div", { class: "adimlar" }, ...liste.map(([no, b, dg, a, sinif]) =>
    el("div", { class: "adim " + (sinif || "") }, el("div", { class: "no" }, no), el("div", { class: "b" }, b), el("div", { class: "d" }, dg), el("div", { class: "a" }, a))));

  // ------------------------------------------------------------ deney başına grafikler
  const GRAFIK = {
    H1(d) {
      const h = d.host, Y = h.is_yukleri, ADI = { tarama: "Sıcak küme + tek seferlik tarama", zipf: "Zipf (α = 0,9)", faz_degisimi: "Faz değişimi", dongu: "Önbellekten büyük döngü" };
      const RENK = { OPT: C.gri, LRU: C.bakir, LFU: C.turkuaz, ARC: C.mavi };
      const sira = ["tarama", "zipf", "faz_degisimi", "dongu"].filter((k) => Y[k]);
      return [panel("İsabet oranı – önbellek boyutu", sira.map((k) => [ADI[k] || k, (g) => Grafik.cizgi(g, {
        x: h.boyutlar, xEtiket: "Önbellek boyutu (blok)", yEtiket: "İsabet oranı (%)", xAd: "Önbellek", yMaks: 100, yMin: 0, alan: false,
        seriler: ["OPT", "LRU", "LFU", "ARC"].map((a) => ({ ad: a === "OPT" ? "OPT (Belady, kuramsal üst sınır)" : a, degerler: Y[k][a].map((v) => v * 100), renk: RENK[a], kesik: a === "OPT", kalinlik: a === "ARC" ? 3.4 : 2.4 })),
        bicim: (v) => "%" + f(v, 1), tikBicim: (v) => "%" + v,
      })]), `${f(h.istek_sayisi)} isteklik sentetik izler, ana makinede Python ile. <b>Tarama</b> yükünde LRU sıcak kümeyi kaybeder; ARC hayalet listeler sayesinde korur. <b>Faz değişiminde</b> LFU eski popüler bloklara takılır.`)];
    },
    H2(d) {
      const S = d.host.senaryolar, ad = Object.keys(S);
      const tutarli = ad.map((k) => Math.round(S[k].tutarli_oran * S[k].durum_sayisi));
      return [
        panel("Çökme durumlarında tutarlı kalma oranı", [["Oran", (g) => Grafik.cubuk(g, {
          kategoriler: ad, yatay: true, seriler: [{ ad: "Tutarlı", degerler: ad.map((k) => S[k].tutarli_oran * 100) }], maks: 100,
          renkFn: (k, i, v) => (v >= 99.99 ? C.yesil : v >= 70 ? C.sari : C.kirmizi), bicim: (v) => "%" + f(v, 0), tikBicim: (v) => "%" + v,
          ipucuEk: (k) => [["", "Erişilebilir durum", f(S[ad[k]].durum_sayisi)], ["", "Kurtarma gerekti", f(S[ad[k]].kurtarma_gereken)]], yukseklik: 300,
        })], ["Durum sayısı", (g) => Grafik.cubuk(g, {
          kategoriler: ad, yatay: true, yigin: true, yukseklik: 300,
          seriler: [{ ad: "Tutarlı", degerler: tutarli, renk: C.yesil }, { ad: "Tutarsız", degerler: ad.map((k, i) => S[k].durum_sayisi - tutarli[i]), renk: C.kirmizi }],
          bicim: (v) => f(v) + " durum", kisaBicim: (v) => f(v), toplamYaz: (v) => f(v),
        })]], "Bir dosyaya blok eklemenin yazmaları (veri D, bit eşlemi B, inode I, günlük, uberblock U) FLUSH bariyerleri arasında <b>her sırayla</b> diske ulaşabilir ve elektrik <b>her an</b> kesilebilir. Model denetimi bütün erişilebilir durumları sayar: copy-on-write, disk FLUSH'a uymasa bile <b>%100</b> tutarlı."),
      ];
    },
    E00b(d) {
      const R = d.kayitlar, n = [1, 2, 4, 8];
      const m = (test, alan) => n.map((k) => bul(metrikli(d, alan), { test, disk_sayisi: k })?.[alan] ?? null);
      const ciz = (test, alan, birim, renk) => (g) => Grafik.cubuk(g, { kategoriler: n.map((k) => k + " disk (paralel)"), seriler: [{ ad: alan, degerler: m(test, alan), renk }], birim, yEtiket: birim });
      return [panel("Ham disk başarımı (ZFS'siz, O_DIRECT, sıkıştırılamaz veri)", [
        ["Sıralı yazma", ciz("write", "yazma_MiBps", "MiB/s", C.bakir)], ["Sıralı okuma", ciz("read", "okuma_MiBps", "MiB/s", C.mavi)],
        ["16K rastgele yazma", ciz("randwrite", "yazma_iops", "IOPS", C.bakir)], ["16K rastgele okuma", ciz("randread", "okuma_iops", "IOPS", C.mavi)],
      ], "Bütün sanal diskler aynı NVMe SSD üzerindeki sabit VHDX dosyalarıdır. Okuma ~1,9 GB/s'ye çıkarken <b>yazmanın tavanı ana makine SSD'sidir</b> (~100–190 MiB/s). Bu yüzden topolojiler arası yazma farkları bu tavanın altında yorumlanır.")];
    },
    E01(d) {
      const T = Object.keys(TOPO), kap = metrikli(d, "verim");
      const tol = (t) => bul(kap, { topoloji: t })?.hata_toleransi;
      const fio = (test, alan) => T.map((t) => bul(metrikli(d, alan), { topoloji: t, test })?.[alan] ?? null);
      const ortak = (seri, birim) => ({ kategoriler: T.map((t) => TOPO[t].replace(" ", "\n")), seriler: [seri], birim, renkFn: (k) => TOL_RENK[tol(T[k])], ipucuEk: (k) => [["", "Hata toleransı", tol(T[k]) + " disk"]], yEtiket: birim });
      const lejant = el("div", { class: "grafik-lejant", style: "margin:0 0 6px" }, ...[0, 1, 2, 3].map((t) => el("span", {}, el("i", { style: `background:${TOL_RENK[t]}` }), `${t} disk tolerans`)));
      const dol = metrikli(d, "ek_yuk"), RS = ["4K", "16K", "128K", "1M"], DT = ["mirror2", "raidz1_4", "raidz2_6", "raidz3_8", "draid2_8"];
      return [
        panel("Topoloji karşılaştırması", [
          ["Kapasite verimi", (g) => Grafik.cubuk(g, { ...ortak({ ad: "Kullanılabilir / ham", degerler: T.map((t) => bul(kap, { topoloji: t }).verim * 100) }, "%"), maks: 100, bicim: (v) => "%" + f(v, 0), ipucuEk: (k) => [["", "Kullanılabilir", f(bul(kap, { topoloji: T[k] }).kullanilabilir_gib, 1) + " / " + f(bul(kap, { topoloji: T[k] }).ham_gib, 0) + " GiB"], ["", "Hata toleransı", tol(T[k]) + " disk"]] })],
          ["Sıralı yazma", (g) => Grafik.cubuk(g, ortak({ ad: "Sıralı yazma", degerler: fio("sirali_yazma", "yazma_MiBps") }, "MiB/s"))],
          ["Sıralı okuma", (g) => Grafik.cubuk(g, ortak({ ad: "Sıralı okuma", degerler: fio("sirali_okuma", "okuma_MiBps") }, "MiB/s"))],
          ["16K rastgele yazma", (g) => Grafik.cubuk(g, ortak({ ad: "16K rastgele yazma", degerler: fio("rastgele_yazma_16k", "yazma_iops") }, "IOPS"))],
          ["16K rastgele okuma", (g) => Grafik.cubuk(g, ortak({ ad: "16K rastgele okuma", degerler: fio("rastgele_okuma_16k", "okuma_iops") }, "IOPS"))],
        ], "Renk, topolojinin kaç disk kaybını veri kaybetmeden atlatabildiğini gösterir. Parite arttıkça tolerans artar, kapasite verimi düşer.", lejant),
        panel("Doldurma (padding) ve parite ek yükü: 512 MiB veri diskte ne kadar yer kaplıyor?", [["Ek yük", (g) => Grafik.cubuk(g, {
          kategoriler: RS.map((r) => "recordsize " + r), seriler: DT.filter((t) => dol.some((r) => r.topoloji === t)).map((t, i) => ({ ad: TOPO[t], degerler: RS.map((r) => bul(dol, { topoloji: t, recordsize: r })?.ek_yuk ?? null), renk: [C.gri, C.m1, C.m2, C.m3, C.bakir][i] })),
          bicim: (v) => f(v, 2) + "×", yEtiket: "Kullanılan / mantıksal", referans: [{ deger: 1, etiket: "ek yük yok (1,0×)", renk: C.gri }],
        })]], "RAIDZ küçük kayıtları parite + doldurma ile yazar; 4K kayıtta veri RAIDZ2'de <b>2 kat</b>, dRAID2'de <b>4 kat</b> yer kapladı. dRAID'in sabit şerit genişliği bu etkiyi büyütür."),
      ];
    },
    E02(d) {
      const A = ["off", "lz4", "zle", "gzip-1", "gzip-6", "gzip-9", "zstd-1", "zstd-3", "zstd-9", "zstd-19"], V = ["metin", "ikili", "gunluk", "rastgele"];
      const R = d.kayitlar, RENK = [C.mavi, C.bakir, C.turkuaz, C.gri];
      const ciz = (alan, birim, bicim, log) => (g) => Grafik.cubuk(g, { kategoriler: A, seriler: V.map((v, i) => ({ ad: VERI_AD[v], degerler: A.map((a) => bul(R, { algoritma: a, veri: v })?.[alan] ?? null), renk: RENK[i] })), birim, bicim, yEtiket: birim, log });
      const cpu = A.map((a) => V.reduce((t, v) => t + (bul(R, { algoritma: a, veri: v })?.yazma_cpu_s || 0), 0));
      return [
        panel("Algoritma × veri türü", [
          ["Sıkıştırma oranı", ciz("oran", "×", (v) => f(v, 2) + "×")], ["Yazma CPU-saniye", ciz("yazma_cpu_s", "CPU-sn", (v) => f(v, 1) + " CPU-sn")],
          ["Yazma hızı", ciz("yazma_MiBps", "MiB/s")], ["Okuma hızı", ciz("okuma_MiBps", "MiB/s")],
        ], "Her algoritma dört veri türünün 400 MiB'lık örnekleriyle denendi. Yazma hızları ana makine SSD önbelleğinin durumuna göre gürültülüdür; algoritmaları <b>CPU-saniye</b> ile karşılaştırmak daha güvenilirdir. Rastgele veride hiçbir algoritma kazanç sağlamaz; lz4 ve zstd bunu erken fark edip vazgeçer."),
        panel("Toplam yazma maliyeti (dört veri türü, 1,6 GiB)", [["CPU-sn", (g) => Grafik.cubuk(g, { kategoriler: A, seriler: [{ ad: "Yazma CPU-sn", degerler: cpu }], renkFn: (k) => (["lz4", "zstd-1", "zstd-3", "off", "zle"].includes(A[k]) ? C.mavi : cpu[k] > 40 ? C.bakir : C.gri), bicim: (v) => f(v, 1) + " CPU-sn", log: true, yEtiket: "CPU-sn (log)" })]],
          "gzip-9 ve zstd-19, lz4'e göre 30 kat ve üzeri işlemci harcar ama oranı yalnızca birkaç puan artırır. Önerilen: varsayılan <b>lz4</b>, arşiv/günlük için <b>zstd-3</b>."),
      ];
    },
    E03(d) {
      const RS = ["4K", "16K", "128K", "1M"], R = d.kayitlar;
      const v = (test, alan) => RS.map((r) => bul(R, { recordsize: r, test })?.[alan] ?? null);
      const tek = (test, alan, birim, renk, log) => (g) => Grafik.cubuk(g, { kategoriler: RS.map((r) => "recordsize " + r), seriler: [{ ad: alan, degerler: v(test, alan), renk }], birim, yEtiket: birim + (log ? " (log)" : ""), log });
      return [panel("recordsize ve erişim deseni uyumu", [
        ["4K rastgele yazma", tek("rastgele_yazma_4k", "yazma_iops", "IOPS", C.bakir, true)], ["4K rastgele okuma", tek("rastgele_okuma_4k", "okuma_iops", "IOPS", C.mavi, true)],
        ["1M sıralı yazma", tek("sirali_yazma_1M", "yazma_MiBps", "MiB/s", C.bakir)], ["1M sıralı okuma", tek("sirali_okuma_1M", "okuma_MiBps", "MiB/s", C.mavi)],
        ["G/Ç büyütmesi", (g) => Grafik.cubuk(g, { kategoriler: RS.map((r) => "recordsize " + r), log: true, yEtiket: "Diskteki bayt / istenen bayt (log)", bicim: (x) => f(x, 1) + "×",
          seriler: [{ ad: "Okuma büyütmesi (4K rastgele okuma)", degerler: v("rastgele_okuma_4k", "okuma_buyutme"), renk: C.mavi }, { ad: "Yazma büyütmesi (4K rastgele yazma)", degerler: v("rastgele_yazma_4k", "yazma_buyutme"), renk: C.bakir }], degerYaz: true })],
      ], "4 KiB'lık bir değişiklik için ZFS bütün kaydı okuyup yeniden yazar (read-modify-write). recordsize=1M'de 4K rastgele yazma <b>56 IOPS</b>'e düşer (4K'da 13 255): veritabanı ve VM disklerinde recordsize iş yüküne eşitlenmelidir. Logaritmik eksen.")];
    },
    E04(d) {
      const A = d.kayitlar.filter((r) => r.bolum === "A_arc"), B = d.kayitlar.filter((r) => r.bolum === "B_l2arc");
      const gA = [...new Set(A.map((r) => r.gecis))].sort(), gB = [...new Set(B.map((r) => r.gecis))].sort();
      return [
        panel("A · ARC: aynı 2 GiB dosyayı art arda okuma", [["Okuma hızı", (g) => Grafik.cizgi(g, {
          x: gA, xEtiket: "Geçiş", xAd: "Geçiş", yEtiket: "MiB/s", birim: "MiB/s", alan: true,
          seriler: [{ ad: "primarycache=all (veri + meta veri önbellekte)", degerler: gA.map((x) => bul(A, { onbellek: "all", gecis: x })?.MiBps ?? null), renk: C.mavi },
            { ad: "primarycache=metadata (yalnız meta veri)", degerler: gA.map((x) => bul(A, { onbellek: "metadata", gecis: x })?.MiBps ?? null), renk: C.gri }],
        })], ["ARC isabet oranı", (g) => Grafik.cizgi(g, {
          x: gA, xEtiket: "Geçiş", xAd: "Geçiş", yEtiket: "%", yMaks: 100, yMin: 0, bicim: (v) => "%" + f(v, 1),
          seriler: [{ ad: "all", degerler: gA.map((x) => (bul(A, { onbellek: "all", gecis: x })?.arc_isabet_orani ?? null) * 100), renk: C.mavi }, { ad: "metadata", degerler: gA.map((x) => { const r = bul(A, { onbellek: "metadata", gecis: x }); return r ? r.arc_isabet_orani * 100 : null; }), renk: C.gri }],
        })]], "İkinci okumada veri RAM'deki ARC'den gelir: <b>1 797 → 7 314 MiB/s</b>. Önbellek yalnız meta veriye sınırlanınca hızlanma kaybolur."),
        panel("B · L2ARC: ARC 1 GiB'a sınırlı, çalışma kümesi ARC'ye sığmıyor", [["Okuma hızı", (g) => Grafik.cizgi(g, {
          x: gB, xEtiket: "Geçiş", xAd: "Geçiş", yEtiket: "MiB/s", birim: "MiB/s",
          seriler: [{ ad: "L2ARC yok", degerler: gB.map((x) => bul(B, { l2arc: "yok", gecis: x })?.MiBps ?? null), renk: C.gri }, { ad: "L2ARC var (6 GiB)", degerler: gB.map((x) => bul(B, { l2arc: "var", gecis: x })?.MiBps ?? null), renk: C.bakir }],
        })], ["L2ARC isabetleri", (g) => Grafik.cubuk(g, { kategoriler: gB.map((x) => x + ". geçiş"), seriler: [{ ad: "L2ARC isabet (blok)", degerler: gB.map((x) => bul(B, { l2arc: "var", gecis: x })?.l2_isabet ?? null), renk: C.bakir }], birim: "blok" })]],
          "<b>Beklenen kazanç çıkmadı:</b> L2ARC isabetleri geçişler boyunca artar (0 → 3 591 blok) ama hız artmaz, çünkü laboratuvarda L2ARC aygıtı havuzla <b>aynı SSD</b> üzerindedir. Gerçek kazanç ancak havuzdan hızlı ayrı bir aygıtla beklenir."),
      ];
    },
    E05(d) {
      const R = d.kayitlar, ad = (r) => `sync=${r.sync}${r.fsync_her_yazma ? " + fsync" : ""}\nSLOG ${r.slog}`;
      const renk = (k) => (R[k].sync === "disabled" ? C.kirmizi : R[k].slog === "var" ? C.turkuaz : C.mavi);
      const ortak = { kategoriler: R.map(ad), renkFn: renk, altBosluk: 50 };
      return [panel("Eşzamanlı 4K yazma: güvenliğin bedeli", [
        ["IOPS", (g) => Grafik.cubuk(g, { ...ortak, seriler: [{ ad: "IOPS", degerler: R.map((r) => r.yazma_iops) }], birim: "IOPS", yEtiket: "IOPS" })],
        ["Onay gecikmesi", (g) => Grafik.cubuk(g, { ...ortak, seriler: [{ ad: "Ortalama (yazma + fsync)", degerler: R.map((r) => r.yazma_lat_ort_ms + (r.fsync_lat_ort_ms || 0)) }], bicim: (v) => f(v, 2) + " ms", yEtiket: "ms" })],
        ["p99 gecikme", (g) => Grafik.cubuk(g, { ...ortak, seriler: [{ ad: "p99 (yazma + fsync)", degerler: R.map((r) => r.yazma_lat_p99_ms + (r.fsync_lat_p99_ms || 0)) }], bicim: (v) => f(v, 1) + " ms", yEtiket: "ms" })],
        ["ZIL nereye yazıldı?", (g) => Grafik.cubuk(g, { kategoriler: R.map(ad), altBosluk: 50, yigin: true, seriler: [{ ad: "ZIL → SLOG aygıtı", degerler: R.map((r) => r.zil_slog_mib), renk: C.turkuaz }, { ad: "ZIL → havuz diskleri", degerler: R.map((r) => r.zil_havuz_mib), renk: C.mavi }], bicim: (v) => f(v, 1) + " MiB", kisaBicim: (v) => f(v, 0), yEtiket: "MiB" })],
      ], `<span style="color:${C.kirmizi}">■</span> sync=disabled 7,8× hızlıdır ama fsync'e "tamam" der ve veriyi 5 s'ye kadar RAM'de tutar: elektrik kesilirse onaylanmış yazmalar kaybolur (bkz. E11). <span style="color:${C.turkuaz}">■</span> Ayrı SLOG aygıtı ZIL yazmalarını havuzdan alır. SLOG'lu p99'daki sıçrama tek seferlik bir SSD duraksamasıdır; ortalama etkilenmez.`)];
    },
    E06(d) {
      const fid = metrikli(d, "geri_donus_s")[0], olc = metrikli(d, "seri_ms")[0], alan = metrikli(d, "snapshot_mib"), klon = metrikli(d, "olusturma_s")[0], vk = metrikli(d, "dosya")[0];
      const out = [];
      if (fid) out.push(el("div", { class: "kart" }, el("div", { class: "panel-ust" }, el("h3", {}, "Fidye yazılımı senaryosu: saldırıdan kurtarmaya")),
        adimlar([["1 · Koruma", "Snapshot alındı", f(fid.snapshot_s, 2) + " s", `${f(vk?.dosya || fid.toplam)} dosya, ${f(vk?.boyut_mib || 0)} MiB`, ""],
          ["2 · Saldırı", "Dosyalar şifrelendi", f(fid.sifrelenen_dosya), `${f(fid.saldiri_s, 1)} s · snapshot'tan sonra ${f(fid.snapshot_sonrasi_yazilan_mib)} MiB yazıldı`, "kotu"],
          ["3 · Tespit", "zfs diff", `${f(fid.degisen)} / ${f(fid.eklenen)} / ${f(fid.silinen)}`, "değişen / eklenen (.kilitli) / silinen", "uyar"],
          ["4 · Kurtarma", "zfs rollback", f(fid.geri_donus_s, 3) + " s", "veri kopyalanmadan, yalnız işaretçi geri alındı", "iyi"],
          ["5 · Doğrulama", "SHA-256", `${f(fid.dogrulanan)} / ${f(fid.toplam)}`, "dosyanın tamamı özgün hâline döndü", "iyi"]]),
        el("p", { class: "not", html: "Fidye simülatörü (<code>fidye.py</code>) yalnızca laboratuvar dizininde çalışacak şekilde kilitlidir; dosyaları SHA-256 anahtar akışıyla \"şifreler\" ve uzantılarını değiştirir. Snapshot salt okunur olduğu için saldırgan dosya sistemi üzerinden ona dokunamaz." })));
      if (olc) out.push(panel(`${olc.adet} snapshot'ın tek tek oluşturulma süresi`, [["Süre", (g) => Grafik.cizgi(g, {
        x: olc.seri_ms.map((_, i) => i + 1), xEtiket: "Snapshot sırası", xAd: "Snapshot", yEtiket: "ms", birim: "ms", nokta: false, alan: true,
        seriler: [{ ad: "Oluşturma süresi", degerler: olc.seri_ms, renk: C.mavi, kalinlik: 1.6 }], isaretler: [],
      })]], `Ortalama <b>${f(olc.ort_ms, 1)} ms</b>, medyan ${f(olc.medyan_ms, 1)} ms, p99 ${f(olc.p99_ms, 1)} ms. İlk 50 ortalaması ${f(olc.ilk50_ort_ms, 1)} ms, son 50 ortalaması ${f(olc.son50_ort_ms, 1)} ms: süre snapshot sayısıyla <b>büyümüyor</b> (O(1)). 500 snapshot'ı tek komutla silmek ${f(olc.toplu_silme_ms, 0)} ms sürdü.`));
      if (alan.length) out.push(panel("Snapshot ne kadar yer kaplar?", [["Alan", (g) => Grafik.cubuk(g, {
        kategoriler: alan.map((r) => `verinin %${r.degisen_yuzde}'i değişti`), seriler: [{ ad: "Snapshot'ın tuttuğu alan", degerler: alan.map((r) => r.snapshot_mib), renk: C.bakir }, { ad: "Veri kümesi", degerler: alan.map((r) => r.veri_mib), renk: C.mavi }], birim: "MiB", yEtiket: "MiB", degerYaz: true,
      })]], `Snapshot alınırken <b>sıfır</b> yer kaplar; yalnızca sonradan değişen blokların eski hâlini tutar. ${klon ? `Klon ${f(klon.olusturma_s, 3)} s'de, ${f(klon.baslangic_kib)} KiB ek alanla oluştu (${f(klon.klon_dosya)} dosya).` : ""}`));
      return out;
    },
    E07(d) {
      const AD = { ext4_tek_disk: "ext4 · diskin %5'i bozuk", ext4_veri_bloklari: "ext4 · dosya bloklarının %5'i", zfs_tek_disk_copies1: "ZFS tek disk · copies=1", zfs_tek_disk_copies2: "ZFS tek disk · copies=2", zfs_mirror: "ZFS mirror · 1 disk bozuk", zfs_raidz2_iki_disk: "ZFS RAIDZ2 · 2 disk bozuk" };
      const R = d.kayitlar.filter((r) => r.son_dogru_mib !== undefined);
      const ciz = (on) => (g) => Grafik.cubuk(g, {
        kategoriler: R.map((r) => AD[r.senaryo] || r.senaryo), yatay: true, yigin: true, yukseklik: 330, solBosluk: 200,
        seriler: [{ ad: "Doğru okunan", degerler: R.map((r) => r[on + "dogru_mib"] ?? r.son_dogru_mib), renk: C.yesil },
          { ad: "Okunamadı (EIO / bağlanamadı)", degerler: R.map((r) => r[on + "okunamayan_mib"] ?? r.son_okunamayan_mib), renk: C.sari },
          { ad: "SESSİZCE BOZUK (hatasız teslim)", degerler: R.map((r) => r[on + "farkli_mib"] ?? r.son_farkli_mib), renk: C.kirmizi }],
        bicim: (v) => f(v) + " parça (1 MiB)", kisaBicim: (v) => f(v), maks: 512, tikBicim: (v) => f(v),
        ipucuEk: (k) => [["", "Bozulan", f(R[k].bozulan_mib, 1) + " MiB"], ["", "Okuma çıkış kodu", String(R[k].okuma_cikis_kodu ?? (R[k].dosya_sistemi === "zfs" ? "EIO (bozuk bloklarda)" : "—"))]],
      });
      const zfs = R.filter((r) => r.dosya_sistemi === "zfs");
      return [
        panel("512 MiB'lık dosyanın akıbeti", [["Scrub sonrası (son)", ciz("son_")], ["İlk okuma (scrub öncesi)", ciz("ilk_")]],
          `Kırmızı, uygulamanın <b>hiçbir hata almadan</b> teslim aldığı yanlış veridir: ext4 dosya bloklarının %5'i bozulunca <code>cat</code> 0 çıkış koduyla bitti ve 1 MiB'lık 512 parçanın <b>289'unda</b> yanlış veri verdi. ZFS her bloğu ebeveynindeki sağlama toplamıyla doğruladı; yedeklilik varsa doğru kopyadan onardı, yoksa EIO döndürdü. ZFS'de kırmızı yok.`),
        panel("ZFS'nin yakaladığı sağlama toplamı hataları", [["CKSUM", (g) => Grafik.cubuk(g, {
          kategoriler: zfs.map((r) => AD[r.senaryo]), seriler: [{ ad: "Toplam CKSUM hatası (okuma + scrub)", degerler: zfs.map((r) => r.toplam_cksum_hata ?? r.cksum_hata), renk: C.mavi }], birim: "hata",
          ipucuEk: (k) => [["", "Scrub onarılan", String(zfs[k].scrub_onarilan)], ["", "Kalıcı hatalı dosya", f(zfs[k].kalici_hatali_dosya)]],
        })]], "Her CKSUM hatası, diskin \"başarıyla\" döndürdüğü ama içeriği yanlış olan bir bloktur. ext4 aynı blokları fark etmeden uygulamaya verir."),
      ];
    },
    E08(d) {
      const R = d.kayitlar.filter((r) => r.asama), T = [...new Set(R.map((r) => r.topoloji))];
      const ASAMA = { saglikli: "Sağlıklı", "1_disk_arizali": "1 disk arızalı", "2_disk_arizali": "2 disk arızalı", resilver_1: "Resilver 1", resilver_2: "Resilver 2", onarim_sonrasi: "Onarım sonrası" };
      const kap = el("div");
      const goster = (t) => {
        kap.innerHTML = "";
        kap.append(adimlar(R.filter((r) => r.topoloji === t).map((r, i) => {
          const res = r.asama.startsWith("resilver");
          return [`${i + 1} · ${r.durum}`, ASAMA[r.asama] || r.asama, res ? f(r.sure_s, 1) + " s" : `${r.dogru_parca}/${r.toplam_parca}`,
            res ? `${r.aktarilan} yeniden yazıldı` : `doğru parça (SHA-256) · ${f(r.okuma_MiBps, 0)} MiB/s`, r.durum === "ONLINE" ? "iyi" : res ? "" : "uyar"];
        })));
      };
      const ust = el("div", { class: "panel-ust" }, el("h3", {}, "Arıza ve onarım akışı"));
      const kart = el("div", { class: "kart" }, ust, kap, el("p", { class: "not", html: "Diskler <code>zpool offline -f</code> ile arızalı duruma düşürüldü; okumalar sürerken 12 parçalık veri kümesinin SHA-256'sı her aşamada doğrulandı. dRAID'de yeniden yapılandırma dağıtık yedek alana yapılır." }));
      bekleyen.push(() => ust.append(secici(T.map((t) => [TOPO[t] || t, () => goster(t)]), kap)));
      const res = R.filter((r) => r.asama.startsWith("resilver"));
      return [kart, panel("Resilver süresi", [["Süre", (g) => Grafik.cubuk(g, {
        kategoriler: res.map((r) => `${TOPO[r.topoloji] || r.topoloji}\n${ASAMA[r.asama]}`), seriler: [{ ad: "Süre", degerler: res.map((r) => r.sure_s), renk: C.mavi }], bicim: (v) => f(v, 1) + " s", yEtiket: "s",
        ipucuEk: (k) => [["", "Aktarılan", res[k].aktarilan]],
      })]], "Resilver yalnızca <b>tahsisli</b> veriyi (1,5 GiB) yeniden kurar; 10 GiB'lık diskin tamamını değil. Klasik RAID diskin her sektörünü kopyalar.")];
    },
    E09(d) {
      const S = ["off", "aes-128-gcm", "aes-256-gcm", "aes-256-ccm"], R = d.kayitlar;
      const s = (test, alan) => S.map((x) => bul(R, { olcum: "sifreleme", sifre: x, test })?.[alan] ?? null);
      const rep = R.filter((r) => r.olcum === "replikasyon" && r.akis_mib), but = bul(R, { olcum: "replikasyon", tur: "butunluk" });
      const sur = bul(R, { olcum: "surdurulebilir_aktarim" }), ham = R.filter((r) => r.olcum === "ham_sifreli_gonderim");
      const REP = { tam: "Tam akış", tam_sikistirilmis_akis: "Tam, sıkıştırılmış (send -c, tahmini)", artimli: "Artımlı (yalnız değişen bloklar)" };
      return [
        panel("Yerel şifrelemenin maliyeti", [
          ["Okuma", (g) => Grafik.cubuk(g, { kategoriler: S, seriler: [{ ad: "Sıralı okuma", degerler: s("sirali_okuma", "okuma_MiBps") }], birim: "MiB/s", yEtiket: "MiB/s", renkFn: (k) => (S[k].includes("ccm") ? C.bakir : k ? C.mavi : C.gri) })],
          ["Yazma", (g) => Grafik.cubuk(g, { kategoriler: S, seriler: [{ ad: "Sıralı yazma", degerler: s("sirali_yazma", "yazma_MiBps") }], birim: "MiB/s", yEtiket: "MiB/s", renkFn: (k) => (S[k].includes("ccm") ? C.bakir : k ? C.mavi : C.gri) })],
        ], "AES-GCM işlemcinin AES-NI/PCLMUL komutlarıyla hızlandırılır; CCM okumada yaklaşık yarı hızdadır. Yazmalar platform tavanında (E00b) olduğu için aralarındaki fark anlamlı değildir."),
        panel("send / receive replikasyonu", [["Akış boyutu", (g) => Grafik.cubuk(g, { kategoriler: rep.map((r) => REP[r.tur] || r.tur), yatay: true, solBosluk: 250, yukseklik: 200, seriler: [{ ad: "Akış", degerler: rep.map((r) => r.akis_mib), renk: C.mavi }], birim: "MiB", ipucuEk: (k) => (rep[k].sure_s ? [["", "Süre", f(rep[k].sure_s, 2) + " s"]] : []) })]],
          "Artımlı akış dosya değil <b>blok</b> düzeyinde fark gönderir: 1 084 MiB'lık veri kümesinde değişiklik 23,2 MiB, 0,32 s.",
          adimlar([["Bütünlük", "Kaynak = hedef", but?.ayni ? "aynı" : "farklı", `içerik özeti ${but?.kaynak || ""}`, but?.ayni ? "iyi" : "kotu"],
            ["Kesinti", `${f(sur?.kesinti_mib)} MiB'da kesildi`, sur?.butunluk ? "sürdürüldü" : "—", `resume token ile kalan ${f(sur?.kalan_mib)} MiB gönderildi`, sur?.butunluk ? "iyi" : ""],
            ["Ham şifreli (-w)", "Yedekte anahtar", ham[0]?.yedekte_anahtar_durumu || "—", ham[0]?.anahtarsiz_baglanabildi ? "anahtarsız bağlandı!" : "yedek sunucu veriyi okuyamaz", ham[0]?.anahtarsiz_baglanabildi ? "kotu" : "iyi"],
            ["Anahtar yüklenince", "İçerik", ham[1]?.icerik_ayni ? "birebir aynı" : "—", "uçtan uca şifreli yedek çalışıyor", ham[1]?.icerik_ayni ? "iyi" : ""]])),
      ];
    },
    E10(d) {
      const off = bul(d.kayitlar, { yontem: "dedup_off" }), on = bul(d.kayitlar, { yontem: "dedup_on" }), bc = bul(d.kayitlar, { yontem: "blok_klonlama" });
      const kat = ["dedup=off", "dedup=on", "cp --reflink (blok klonlama)"];
      const ayrilan = [off?.ayrilan_mib, on?.ayrilan_mib, bc ? (off ? off.mantiksal_mib / (bc.kopya + 1) : 512) + bc.ek_alan_mib : null];
      const form = el("div", { class: "form-satir" });
      const tb = el("input", { type: "number", value: 10, min: 0.1, step: 0.5 }), rs = el("select", {}, ...["16K", "64K", "128K", "1M"].map((x) => el("option", { value: x, selected: x === "128K" ? "selected" : null }, x)));
      const sonuc = el("b", { style: "font-size:16px" });
      const hesap = () => {
        const kayit = (parseFloat(tb.value) || 0) * 2 ** 40 / (parseInt(rs.value) * (rs.value.endsWith("M") ? 2 ** 20 : 2 ** 10));
        const bayt = kayit * (on?.ddt_kayit_basina_bellek || 191);
        sonuc.textContent = `≈ ${f(kayit / 1e6, 1)} milyon DDT kaydı → ${bayt >= 2 ** 30 ? f(bayt / 2 ** 30, 2) + " GiB" : f(bayt / 2 ** 20, 0) + " MiB"} RAM`;
      };
      tb.oninput = rs.onchange = hesap; hesap();
      form.append(el("label", {}, "Benzersiz veri", tb, "TiB"), el("label", {}, "recordsize", rs), sonuc);
      return [
        panel("2,5 GiB'lık tekrarlı veri ne kadar yer kaplıyor?", [["Ayrılan alan", (g) => Grafik.cubuk(g, { kategoriler: kat, yatay: true, solBosluk: 210, yukseklik: 210, seriler: [{ ad: "Ayrılan", degerler: ayrilan }], renkFn: (k) => [C.gri, C.bakir, C.mavi][k], birim: "MiB" })],
          ["Süre", (g) => Grafik.cubuk(g, { kategoriler: kat, yatay: true, solBosluk: 210, yukseklik: 210, log: true, seriler: [{ ad: "Süre", degerler: [off?.yazma_s, on?.yazma_s, bc?.sure_s] }], renkFn: (k) => [C.gri, C.bakir, C.mavi][k], bicim: (v) => f(v, 2) + " s" })]],
          `dedup her bloğun özetini bellekteki DDT tablosunda tutar: <b>${f(on?.ddt_kayit)} kayıt</b>, kayıt başına <b>${f(on?.ddt_kayit_basina_bellek)} B</b>. Blok klonlama (OpenZFS 2.2+) aynı kazancı tablo tutmadan, kopyalama anında sağlar.`),
        el("div", { class: "kart" }, el("div", { class: "panel-ust" }, el("h3", {}, "DDT bellek hesaplayıcısı (ölçülen 191 B/kayıt ile)")), form,
          el("p", { class: "not", html: "Tahmin, bu deneyde ölçülen kayıt başına bellek değerini kullanır; gerçek tablo boyutu tekrar oranına ve ZFS sürümüne göre değişir. Sonuç: dedup ancak bol RAM'li sunucuda ve yüksek tekrar oranında anlamlıdır; dosya kopyaları için blok klonlama yeterlidir." })),
      ];
    },
    E11(d) {
      const S = B20.e11_seri, son = d.kayitlar.find((r) => r.asama === "sonra") || {};
      const x = S.sync.nokta.map((p) => p[0]), as = S.async.nokta;
      const out = [panel("Fişi çekilen sunucuda hangi kayıtlar diske ulaştı?", [["Birikimli kayıt", (g) => Grafik.cizgi(g, {
        x, xEtiket: "Başlangıçtan itibaren süre (s)", xAd: "t", xBicim: (v) => f(v, 1) + " s", yEtiket: "Diskte kalan geçerli kayıt", nokta: false, alan: true,
        seriler: [{ ad: "sync.log (her kayıttan sonra fsync)", degerler: S.sync.nokta.map((p) => p[1]), renk: C.mavi, kalinlik: 4 },
          { ad: "async.log (fsync yok)", degerler: x.map((_, i) => (as[i] ? as[i][1] : as.at(-1)[1])), renk: C.bakir }],
        bolgeler: [{ x1: S.async.son_s, x2: S.sync.son_s, etiket: `async: son ${f(S.sync.son_s - S.async.son_s, 2)} s kayıp`, renk: C.kirmizi }],
        isaretler: [{ x: S.sync.son_s, etiket: "güç kesildi", renk: C.kirmizi, y: 34 }],
      })]], `İki süreç her ~2 ms'de sıra numaralı, sağlama toplamlı kayıt yazdı; Hyper-V ile VM'in gücü aniden kesildi. Yeniden açılışta <b>fsync'li ${f(son.sync_gecerli_kayit)} kaydın hiçbiri</b> kaybolmadı. fsync'siz dosya son ~${f(son.async_kayip_s, 2)} s'yi (${f(son.async_kayip_kayit)} kayıt) kaybetti, ama kayıp yalnızca sondadır (önek tutarlı): ortada bozuk ya da atlanmış kayıt yok. Bu, txg aralığının (5 s) doğrudan sonucudur.`)];
      out.push(el("div", { class: "kart" }, el("div", { class: "panel-ust" }, el("h3", {}, "Yeniden açılış denetimi")), adimlar([
        ["fsck", "Gerekti mi?", son.fsck_gerekti ? "Evet" : "Hayır", "copy-on-write: tutarsız durum yok", son.fsck_gerekti ? "kotu" : "iyi"],
        ["İçe aktarma", "zpool import", f(son.ice_aktarma_s, 2) + " s", "ZIL yeniden oynatma dahil", "iyi"],
        ["Scrub", son.havuz_durumu, f(son.cksum_hata) + " hata", "CKSUM hatası yok", son.cksum_hata ? "kotu" : "iyi"],
        ["sync.log", "bozuk / boşluk", `${f(son.sync_bozuk_kayit)} / ${f(son.sync_sira_boslugu)}`, `${f(son.sync_gecerli_kayit)} geçerli kayıt`, "iyi"],
        ["async.log", "önek tutarlı", son.async_onek_tutarli ? "Evet" : "Hayır", `${f(son.async_kayip_kayit)} kayıt ≈ ${f(son.async_kayip_s, 2)} s kayıp`, "uyar"]])));
      return out;
    },
    E12(d) {
      // Tekrarlı ölçümler: ortalama ± %95 güven aralığı (Student t), tek tek tekrarlar ve ilk (tek koşuluk) ölçüm
      const T95 = { 1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262 };
      const oz = (x) => { const n = x.length, m = x.reduce((a, b) => a + b, 0) / n, sd = n > 1 ? Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1)) : 0, y = n > 1 ? (T95[n - 1] || 1.96) * sd / Math.sqrt(n) : 0; return { n, m, sd, y, cv: m ? 100 * sd / m : 0 }; };
      const ilk = (kod) => (B20.deneyler.find((x) => x.kod === kod) || {}).kayitlar || [];
      const E01 = ilk("E01"), E03 = ilk("E03"), E05 = ilk("E05");
      const grup = (kats, deg, tek, renkler, birim, b) => (g) => {
        const zs = kats.map((k) => deg(k)), o = zs.map(oz);
        Grafik.cubuk(g, { kategoriler: kats.map((k) => k.ad), altBosluk: 50, birim, renkFn: (k) => renkler[k % renkler.length],
          seriler: [{ ad: "Ortalama", degerler: o.map((x) => x.m), hata: o.map((x) => [x.m - x.y, x.m + x.y]), noktalar: zs, tek: kats.map(tek) }],
          bicim: (v) => f(v, b) + " " + birim,
          ipucuEk: (k) => [["", "%95 güven aralığı", `${f(o[k].m - o[k].y, b)} – ${f(o[k].m + o[k].y, b)}`], ["", `Std / CV (n=${o[k].n})`, `${f(o[k].sd, b)} / %${f(o[k].cv, 1)}`],
            ...(tek(kats[k]) != null ? [[C.kirmizi, "İlk tek koşu", f(tek(kats[k]), b)]] : [])] });
      };
      const R = d.kayitlar, topo = ["stripe4", "mirror2", "raidz2_6"].map((t) => ({ ad: TOPO[t], t }));
      const TT = [["sirali_yazma", "yazma_MiBps", "Sıralı yazma", "MiB/s"], ["sirali_okuma", "okuma_MiBps", "Sıralı okuma", "MiB/s"], ["rastgele_yazma_16k", "yazma_iops", "16K rastgele yazma", "IOPS"]];
      const RS = ["4K", "128K"].map((x) => ({ ad: "recordsize " + x, x }));
      const SY = [["yok", "standard", "sync=standard\nSLOG yok"], ["yok", "disabled", "sync=disabled\nSLOG yok"], ["var", "standard", "sync=standard\nSLOG var"]].map(([sl, sy, ad]) => ({ ad, sl, sy }));
      const not = `Çubuk: ${f(Math.max(...R.map((r) => r.tekrar || 0)))} tekrarın ortalaması · dikey çizgi: <b>%95 güven aralığı</b> · noktalar: tek tek tekrarlar · <span style="color:${C.kirmizi}">◆</span> ilk tek koşuluk ölçüm (E01/E03/E05). Tekrarlar iç içe ve dönen sırayla koşturuldu; topoloji ölçümlerinde havuz her tekrarda sıfırdan kuruldu.`;
      return [
        panel("A · Topolojiler (E01'in tekrarı)", TT.map(([test, alan, ad, birim]) => [ad, grup(topo, (k) => R.filter((r) => r.bolum === "topoloji" && r.topoloji === k.t && r.test === test).map((r) => r[alan]),
          (k) => bul(E01, { olcum: "fio", topoloji: k.t, test })?.[alan] ?? null, [C.mavi, C.bakir, C.turkuaz], birim, 0)]), not),
        panel("B · recordsize (E03'ün tekrarı)", [["4K rastgele yazma", grup(RS, (k) => R.filter((r) => r.bolum === "recordsize" && r.recordsize === k.x).map((r) => r.yazma_iops),
          (k) => bul(E03, { recordsize: k.x, test: "rastgele_yazma_4k" })?.yazma_iops ?? null, [C.mavi, C.gri], "IOPS", 0)],
          ["Yazma büyütmesi", grup(RS, (k) => R.filter((r) => r.bolum === "recordsize" && r.recordsize === k.x && r.yazma_buyutme).map((r) => r.yazma_buyutme),
          (k) => bul(E03, { recordsize: k.x, test: "rastgele_yazma_4k" })?.yazma_buyutme ?? null, [C.mavi, C.gri], "×", 1)]]),
        panel("C · Eşzamanlı yazma (E05'in tekrarı)", [["fsync'li 4K yazma", grup(SY, (k) => R.filter((r) => r.bolum === "sync" && r.slog === k.sl && r.sync === k.sy).map((r) => r.yazma_iops),
          (k) => bul(E05, { slog: k.sl, sync: k.sy, fsync_her_yazma: 1 })?.yazma_iops ?? null, [C.mavi, C.kirmizi, C.turkuaz], "IOPS", 0)]],
          "Welch t-testi ve Holm düzeltmeli p değerleri <b>Tablolar ve şekiller</b> sekmesindedir: bir farkın tekrarlar arasındaki gürültüden büyük olup olmadığını gösterir."),
      ];
    },
    E13(d) {
      const AD = { yavas: "8 MiB/s · txg_timeout 5 s", yavas_t1: "8 MiB/s · txg_timeout 1 s", hizli: "Sınırsız · txg_timeout 5 s" };
      const RENK = { yavas: C.mavi, yavas_t1: C.turkuaz, hizli: C.bakir };
      const T = d.kayitlar.filter((r) => r.olcum === "txg"), O = d.kayitlar.filter((r) => r.olcum === "ozet"), P = d.kayitlar.find((r) => r.olcum === "parametre") || {};
      const sen = Object.keys(AD).filter((k) => O.some((o) => o.senaryo === k));
      return [
        panel("Her txg ne zaman açıldı, ne kadar kirli veri biriktirdi?", sen.map((k) => [AD[k], (g) => { const t = T.filter((r) => r.senaryo === k);
          Grafik.cubuk(g, { kategoriler: t.map((r) => f(r.t_s, 1) + " s"), seriler: [{ ad: "Kirli veri", degerler: t.map((r) => r.kirli_mib), renk: RENK[k] }], birim: "MiB", yEtiket: "Kirli veri (MiB / txg)", degerYaz: t.length <= 16,
            ipucuEk: (i) => [["", "Açık kaldığı süre", f(t[i].acik_ms / 1000, 2) + " s"], ["", "Diske yazılan", f(t[i].yazilan_mib, 1) + " MiB"], ["", "Senkronizasyon", f(t[i].sync_ms, 0) + " ms"]] }); }]),
          `Her çubuk bir işlem grubu (txg); x ekseni txg'nin açıldığı an. <b>Yavaş</b> yükte txg'ler zaman aşımıyla (<code>zfs_txg_timeout</code>) kapanır ve her biri o sürede gelen veriyi toplar; zaman aşımı 1 s yapılınca txg'ler beş kat sıklaşır ve küçülür. <b>Sınırsız</b> yükte disk yetişemez: bir önceki txg'nin diske yazılması sürerken açık txg kapanamaz ve büyümeye devam eder; kirli veri <code>zfs_dirty_data_max</code> sınırına yaklaşınca ZFS'nin yazma kısıcısı (throttle) uygulamayı kademeli olarak yavaşlatır. E11'de fsync'siz dosyanın son ~2,65 s'yi kaybetmesinin nedeni bu tamponlamadır.`),
        panel("Senaryoların özeti", [["txg süresi", (g) => Grafik.cubuk(g, { kategoriler: sen.map((k) => AD[k].replace(" · ", "\n")), altBosluk: 50, renkFn: (i) => RENK[sen[i]],
          seriler: [{ ad: "Medyan txg süresi", degerler: sen.map((k) => O.find((o) => o.senaryo === k).txg_acik_medyan_ms / 1000) }], bicim: (v) => f(v, 2) + " s", yEtiket: "s" })],
          ["Kirli veri", (g) => Grafik.cubuk(g, { kategoriler: sen.map((k) => AD[k].replace(" · ", "\n")), altBosluk: 50, renkFn: (i) => RENK[sen[i]],
          seriler: [{ ad: "Ortalama kirli veri / txg", degerler: sen.map((k) => O.find((o) => o.senaryo === k).kirli_ort_mib) }], birim: "MiB", yEtiket: "MiB" })]]),
      ];
    },
  };

  // ------------------------------------------------------------ öne çıkan sayılar (ham veriden)
  const KPI = {
    H1: (d) => { const t = d.host.is_yukleri.tarama, i = d.host.boyutlar.indexOf(1000); return [[`+${f((t.ARC[i] - t.LRU[i]) * 100, 1)} puan`, "Tarama yükünde ARC − LRU (1000 blok)", C.mavi], [`${f((t.OPT[i] - t.ARC[i]) * 100, 1)} puan`, "ARC'nin kuramsal optimuma (OPT) uzaklığı", C.mavi], [f(d.host.istek_sayisi), "İz başına istek", C.bakir]]; },
    H2: (d) => Object.entries(d.host.senaryolar).filter(([k]) => /bariyersiz|FLUSH/.test(k)).map(([k, v]) => [`%${f(v.tutarli_oran * 100, 0)}`, k, v.tutarli_oran > 0.999 ? C.yesil : C.kirmizi]),
    E00b: (d) => { const r = metrikli(d, "okuma_MiBps"), w = metrikli(d, "yazma_MiBps"); return [[f(Math.max(...r.map((x) => x.okuma_MiBps)), 0) + " MiB/s", "En yüksek sıralı okuma", C.mavi], [f(Math.max(...w.map((x) => x.yazma_MiBps)), 0) + " MiB/s", "Yazma tavanı (ana makine SSD)", C.bakir], ["4 + 8", "Paralel disk sayısı denendi (1/2/4/8)", C.gri]]; },
    E01: (d) => { const k = metrikli(d, "verim"); const b = (t) => bul(k, { topoloji: t }); return [[`%${f(b("stripe4").verim * 100, 0)} → %${f(b("raidz3_8").verim * 100, 0)}`, "Kapasite verimi: stripe → RAIDZ3", C.mavi], [`%${f(b("raidz2_6").verim * 100, 0)}`, "RAIDZ2 ×6 verimi (2 disk tolerans)", C.bakir], ["7", "Topoloji × 4 fio testi", C.gri]]; },
    E02: (d) => { const g = (a, v) => bul(d.kayitlar, { algoritma: a, veri: v }); return [[f(g("lz4", "gunluk").oran, 2) + "×", "lz4 · sunucu günlüğü", C.mavi], [f(g("zstd-3", "gunluk").oran, 2) + "×", "zstd-3 · sunucu günlüğü", C.mavi], [f(g("lz4", "rastgele").oran, 2) + "×", "Rastgele veride (kazanç yok, ceza da yok)", C.gri]]; },
    E03: (d) => { const g = (r, t) => bul(d.kayitlar, { recordsize: r, test: t }); return [[f(g("4K", "rastgele_yazma_4k").yazma_iops / g("1M", "rastgele_yazma_4k").yazma_iops, 0) + "×", "4K yazmada 1M recordsize yavaşlaması", C.kirmizi], [f(g("1M", "rastgele_yazma_4k").yazma_buyutme, 0) + "×", "Yazma büyütmesi (1M)", C.sari], [f(g("1M", "sirali_okuma_1M").okuma_MiBps, 0) + " MiB/s", "1M sıralı okuma", C.mavi]]; },
    E04: (d) => { const A = d.kayitlar.filter((r) => r.bolum === "A_arc" && r.onbellek === "all"); const l2 = Math.max(...d.kayitlar.map((r) => r.l2_isabet || 0)); return [[f(A[1].MiBps / A[0].MiBps, 1) + "×", "Sıcak okuma hızlanması (ARC)", C.mavi], [`%${f(A[1].arc_isabet_orani * 100, 0)}`, "İkinci geçişte ARC isabeti", C.yesil], [f(l2), "En yüksek L2ARC isabeti (blok)", C.bakir]]; },
    E05: (d) => { const R = d.kayitlar, st = R[0], dis = R.find((r) => r.sync === "disabled"), sl = R.find((r) => r.slog === "var" && r.sync === "always"); return [[f(dis.yazma_iops / st.yazma_iops, 1) + "×", "sync=disabled hızı (ama güvensiz)", C.kirmizi], [f(st.yazma_iops, 0), "Güvenli fsync'li IOPS", C.mavi], [f(sl.zil_slog_mib, 0) + " MiB", "SLOG'a taşınan ZIL yazımı", C.yesil]]; },
    E06: (d) => { const r = metrikli(d, "geri_donus_s")[0], o = metrikli(d, "ort_ms")[0]; return [[`${f(r.dogrulanan)}/${f(r.toplam)}`, "Kurtarılan dosya (SHA-256)", C.yesil], [f(r.geri_donus_s, 3) + " s", "Rollback süresi", C.mavi], [f(o.ort_ms, 1) + " ms", "Snapshot oluşturma (ort., 500 adet)", C.mavi]]; },
    E07: (d) => { const e = bul(d.kayitlar, { senaryo: "ext4_veri_bloklari" }), m = bul(d.kayitlar, { senaryo: "zfs_mirror" }), z = d.kayitlar.filter((r) => r.dosya_sistemi === "zfs"); return [[f(e?.son_farkli_mib) + " / 512", "ext4'ün hatasız verdiği yanlış parça (1 MiB)", C.kirmizi], [f(z.reduce((a, r) => a + (r.son_farkli_mib || 0), 0)), "ZFS'nin verdiği yanlış parça (4 senaryo)", C.yesil], [`${f(m?.son_dogru_mib)} / 512`, "Mirror'da onarım sonrası doğru parça", C.mavi]]; },
    E08: (d) => { const r = d.kayitlar.filter((x) => x.asama === "2_disk_arizali")[0], res = d.kayitlar.filter((x) => x.sure_s); return [[`${r?.dogru_parca} / ${r?.toplam_parca}`, "2 disk kaybında doğru parça", C.yesil], [f(Math.min(...res.map((x) => x.sure_s)), 1) + "–" + f(Math.max(...res.map((x) => x.sure_s)), 1) + " s", "Resilver süresi", C.mavi], [res[0]?.aktarilan, "Yeniden yazılan (yalnız dolu veri)", C.mavi]]; },
    E09: (d) => { const g = (s) => bul(d.kayitlar, { sifre: s, test: "sirali_okuma" })?.okuma_MiBps; const a = bul(d.kayitlar, { tur: "artimli" }), t = bul(d.kayitlar, { tur: "tam" }); return [[f(g("aes-256-gcm") / g("aes-256-ccm"), 1) + "×", "GCM / CCM okuma hızı", C.mavi], [f(a.akis_mib, 1) + " MiB", `Artımlı akış (tam: ${f(t.akis_mib)} MiB)`, C.bakir], ["aynı", "Replikasyon bütünlüğü", C.yesil]]; },
    E10: (d) => { const on = bul(d.kayitlar, { yontem: "dedup_on" }), bc = bul(d.kayitlar, { yontem: "blok_klonlama" }); return [[f(on.oran, 1) + "×", "dedup kazancı", C.sari], [f(on.ddt_kayit_basina_bellek) + " B", "DDT bellek / kayıt", C.kirmizi], [f(bc.sure_s, 2) + " s", `Blok klonlama (${bc.bclone_orani})`, C.mavi]]; },
    E11: (d) => { const s = d.kayitlar.find((r) => r.asama === "sonra"); return [["0", `Kaybolan fsync'li kayıt (${f(s.sync_gecerli_kayit)} içinden)`, C.yesil], [f(s.ice_aktarma_s, 2) + " s", "Havuzun yeniden açılması (fsck yok)", C.mavi], [f(s.async_kayip_s, 2) + " s", "fsync'siz kaybedilen pencere", C.sari]]; },
    E12: (d) => { const o = B20.ozet.e12 || {}; return [[`n = ${f(o.n)}`, "Ölçüm başına tekrar", C.mavi], [`%${f(o.cv_medyan, 1)}`, `Medyan değişkenlik katsayısı (en çok %${f(o.cv_maks, 1)})`, C.mavi], [`${f(o.anlamli)}/${f(o.karsilastirma)}`, "Anlamlı karşılaştırma (Welch, Holm)", C.yesil]]; },
    E13: (d) => { const o = (k) => d.kayitlar.find((r) => r.olcum === "ozet" && r.senaryo === k) || {}; return [[f(o("yavas").txg_acik_medyan_ms / 1000, 2) + " s", "Yavaş yazmada txg süresi (timeout 5 s)", C.mavi], [f(o("yavas_t1").txg_acik_medyan_ms / 1000, 2) + " s", "timeout 1 s ile", C.bakir], [f(o("hizli").txg_acik_medyan_ms / 1000, 2) + " s", "Sınırsız yazmada (disk yetişemiyor)", C.bakir]]; },
  };

  // ------------------------------------------------------------ liste görünümü
  const TEMA = [
    ["Veri güvende mi?", "Bozulma, saldırı, disk arızası ve elektrik kesintisi", ["E07", "E06", "E08", "E11", "H2"]],
    ["Hızı ne belirliyor?", "Önbellek, kayıt boyutu ve yazma tamponu", ["E04", "H1", "E03", "E05", "E13"]],
    ["Alan nasıl kullanılıyor?", "Disk düzeni, sıkıştırma, tekilleştirme ve yedekleme", ["E01", "E02", "E10", "E09"]],
    ["Ölçümlere güvenilir mi?", "Platformun sınırı ve tekrarlanabilirlik", ["E00b", "E12"]],
  ];
  // deneyle aynı mekanizmayı gösteren simülatör
  const SIM = { E01: ["raidz", "Havuz ve RAID-Z"], E08: ["raidz", "Havuz ve RAID-Z"], E06: ["cow", "Copy-on-write"], E11: ["cow", "Copy-on-write"], H2: ["cow", "Copy-on-write"],
    E07: ["onarim", "Bozulma ve onarım"], E04: ["arc", "ARC ve LRU"], H1: ["arc", "ARC ve LRU"] };
  const deney = (kod) => B20.deneyler.find((d) => d.kod === kod);

  // Ölçümler iki ayrı günde yapıldı: her günün kendi zaman ölçeği var
  function zamanCizelgesi() {
    const dk = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
    const saat = (t) => `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.round(t % 60)).padStart(2, "0")}`;
    const kap = el("div");
    for (const gun of [...new Set(B20.deneyler.map((d) => d.gun).filter(Boolean))]) {
      const D = B20.deneyler.filter((d) => d.gun === gun).sort((a, b) => dk(a.zaman[0]) - dk(b.zaman[0]));
      const bas = Math.min(...D.map((x) => dk(x.zaman[0]))), son = Math.max(...D.map((x) => dk(x.zaman[1]) + 1));
      kap.append(el("h3", { style: "margin:18px 0 0" }, gun), el("div", { class: "zaman-olcek" }, ...[0, 1, 2, 3, 4].map((i) => el("span", {}, saat(bas + ((son - bas) * i) / 4)))));
      for (const x of D) {
        const s = dk(x.zaman[0]), e = dk(x.zaman[1]) + 1;
        kap.append(el("a", { class: "zaman-satir", href: "#deneyler/" + x.kod, title: `${x.zaman[0]}–${x.zaman[1]}` }, el("span", {}, el("b", {}, x.kod), x.baslik),
          el("div", { class: "iz" }, el("i", { style: `left:${(100 * (s - bas)) / (son - bas)}%;width:${Math.max(0.6, (100 * (e - s)) / (son - bas))}%` }))));
      }
    }
    return kap;
  }

  function liste(kap) {
    kap.append(el("div", { class: "baslik-blok" }, el("div", {}, el("h1", {}, "16 deney, dört soru"),
      el("p", {}, "Her kart ölçümün küçük grafiğini ve kısa yanıtını gösterir. Karta tıklayınca bütün grafikler, tablolar, ham veri ve betik açılır."))));
    const bolumler = TEMA.map(([ad, alt, kodlar]) => el("section", {}, el("div", { class: "tema-bas" }, el("h2", {}, ad), el("p", {}, alt)),
      el("div", { class: "deney-izgara" }, ...kodlar.map((k) => GenelSayfa.kart(k, deney(k).baslik)))));
    const suzgec = el("div", { class: "suzgec", role: "group", "aria-label": "Soruya göre süz" });
    const suz = (i) => { bolumler.forEach((b, j) => { b.hidden = i >= 0 && i !== j; }); [...suzgec.children].forEach((x, j) => x.setAttribute("aria-pressed", j === i + 1)); };
    suzgec.append(dugme("Hepsi", () => suz(-1)), ...TEMA.map(([ad, , ks], i) => dugme(`${ad} (${ks.length})`, () => suz(i))));
    suz(-1);
    kap.append(suzgec, ...bolumler);
    kap.append(el("div", { class: "bolum" },
      el("details", { class: "kart" }, el("summary", {}, "Ölçümler nasıl okunmalı?", el("span", {}, "ölçüm ortamının sınırları")), el("div", { class: "metin", html: B20.metinler.SINIRLAR })),
      el("details", { class: "kart" }, el("summary", {}, "Deney tasarımı", el("span", {}, "soru, yöntem ve metrik")), el("div", {}, veriTablosu({ basliklar: ["Kod", "Araştırma sorusu", "Yöntem", "Metrik"], satirlar: B20.deneyler.map((d) => [d.kod, d.soru, d.yontem, d.metrik]) }))),
      el("details", { class: "kart" }, el("summary", {}, "Ölçüm zamanları", el("span", {}, "ham kayıtların zaman damgalarından")), el("div", {}, zamanCizelgesi()))));
  }

  // ------------------------------------------------------------ ayrıntı görünümü
  const dilBul = (yol) => (yol.endsWith(".py") ? "py" : yol.endsWith(".ps1") ? "ps1" : "sh");

  // Kanıtlar sekmesi: konsol günlüğü, ham veri, betik
  function kanitlar(d) {
    const gunluk = (p) => {
      const ara = el("input", { type: "search", placeholder: "Günlükte ara (ör. ONLINE, cksum)", "aria-label": "Günlükte ara" }), pre = el("pre", { class: "gunluk-pre" }), satirlar = d.gunluk.split("\n");
      const say = el("span", { class: "kucuk" });
      const ciz = () => { const q = ara.value.trim().toLowerCase(), b = satirlar.filter((s) => !q || s.replace(/<[^>]+>/g, "").toLowerCase().includes(q)); pre.innerHTML = b.map((s) => `<span class="sat">${s || " "}</span>`).join(""); say.textContent = q ? `${b.length} / ${satirlar.length} satır` : `${satirlar.length} satır, betiğin TrueNAS'taki gerçek çıktısı`; };
      ara.oninput = ciz; ciz();
      p.replaceChildren(el("div", { class: "arac" }, ara, say), el("div", { class: "kod-kap" }, pre));
    };
    const ham = (p) => {
      const metin = d.kayitlar ? d.kayitlar.map((r) => JSON.stringify(r)).join("\n") : JSON.stringify(d.host, null, 1);
      const ad = d.ham_dosya ? d.ham_dosya.split("/").pop() : d.kod.toLowerCase() + ".json", satir = metin.split("\n");
      p.replaceChildren(el("div", { class: "arac" }, dugme(ad + " dosyasını indir", () => indir(ad, metin + "\n", d.kayitlar ? "application/x-ndjson" : "application/json"), { simge: "indir" }),
        el("span", { class: "kucuk" }, (d.ham_dosya ? `${d.ham_dosya}, her satır bir ölçüm` : "results/host/ klasöründen") + (satir.length > 400 ? `. İlk 400 satır gösteriliyor (toplam ${sayi(satir.length)})` : ""))),
        el("div", { class: "kod-kap" }, el("pre", { class: "gunluk-pre", html: satir.slice(0, 400).map((s) => `<span class="sat">${kacis(s)}</span>`).join("") })));
    };
    const betik = (p) => {
      const pre = el("pre"), serit = el("div", { class: "dosya-sekme" });
      const dosyalar = [...d.betikler, ...(d.kod.startsWith("E") ? ["lab/zfs/ortak.sh"] : [])].filter((b) => B20.betikler[b] !== undefined);
      const ac = (b) => { pre.innerHTML = kodGoster(B20.betikler[b], dilBul(b)); serit.querySelectorAll("button").forEach((x) => x.classList.toggle("aktif", x.dataset.b === b)); };
      dosyalar.forEach((b) => serit.append(dugme(b, () => ac(b), { "data-b": b })));
      p.replaceChildren(serit, el("div", { class: "kod-kap" }, pre));
      if (dosyalar.length) ac(dosyalar[0]);
    };
    const govde = el("div", { style: "margin-top:14px" });
    return el("div", {}, secici([...(d.gunluk ? [["Konsol günlüğü", gunluk]] : []), ["Ham veri", ham], ["Betik", betik]], govde), govde);
  }

  function detay(kap, d, altSekme) {
    const sira = TEMA.flatMap((t) => t[2]), i = sira.indexOf(d.kod);
    const sec = el("select", { "aria-label": "Başka bir deneye geç" }, ...TEMA.map(([ad, , ks]) => el("optgroup", { label: ad }, ...ks.map((k) => el("option", { value: k, selected: k === d.kod ? "" : null }, `${k} · ${deney(k).baslik}`)))));
    sec.onchange = () => (location.hash = "#deneyler/" + sec.value);
    kap.append(el("div", { class: "deney-ust" }, el("a", { class: "geri", href: "#deneyler" }, ikon("geri"), "Bütün deneyler"),
      el("div", { class: "gezinme" }, dugme("", () => komsu(-1), { sinif: "simge", simge: "geri", "aria-label": "Önceki deney", disabled: i <= 0 ? "" : null }), sec, dugme("", () => komsu(1), { sinif: "simge", simge: "ileri", "aria-label": "Sonraki deney", disabled: i >= sira.length - 1 ? "" : null }))),
      el("div", { class: "deney-bas" }, el("div", { class: "kod" }, el("b", {}, d.kod), ` · ${d.soru}`), el("h1", {}, d.baslik), el("p", { class: "kisa" }, GenelSayfa.OZ[d.kod] || "")));
    const sim = SIM[d.kod], ana = el("div", { class: "ana" }), kutu = el("div", { class: "deney-govde" });
    try {
      const k = KPI[d.kod] ? KPI[d.kod](d) : [];
      if (k.length) kutu.append(el("div", { class: "kpi-satir" }, ...k.map(([v, a, r]) => el("div", { class: "kpi" }, el("div", { class: "d" + (r === C.kirmizi ? " kotu-yazi" : r === C.yesil ? " iyi-yazi" : "") }, v), el("div", { class: "a" }, a)))));
    } catch (h) { console.warn("KPI", d.kod, h); }
    const bilgi = (a, b) => el("div", {}, el("dt", {}, a), el("dd", {}, b));
    kutu.append(ana, el("dl", { class: "deney-bilgi" }, bilgi("Neden önemli?", GenelSayfa.NEDEN[d.kod] || ""), bilgi("Nasıl ölçüldü?", d.yontem), bilgi("Ne ölçüldü?", d.metrik),
      bilgi("Ne zaman?", d.zaman ? `${d.gun}, ${[...new Set(d.zaman)].join("–")}, ${d.kayitlar.length} kayıt` : "Ana makinede çalışan model; sunucu gerekmez"),
      sim ? bilgi("Kendiniz deneyin", el("a", { href: "#" + sim[0] }, sim[1] + " simülatörü")) : null));
    kap.append(kutu);

    const parcalar = [["Grafikler", "grafik", (p) => {
      try { (GRAFIK[d.kod] ? GRAFIK[d.kod](d) : []).forEach((x) => p.append(x)); }
      catch (h) { console.error(h); p.append(el("div", { class: "kart bos-durum" }, "Grafik çizilemedi: " + h.message)); }
    }]];
    if (d.yorum || d.giris) parcalar.push(["Yorum", "yorum", (p) => p.append(el("div", { class: "metin", html: (d.giris || "") + (d.yorum || "") }))]);
    if (d.tablolar.length || d.sekiller.length) parcalar.push(["Tablolar ve şekiller", "tablo", (p) => {
      d.tablolar.forEach((t) => p.append(el("div", { style: "margin-bottom:18px" }, veriTablosu(B20.tablolar[t]))));
      d.sekiller.forEach((s) => p.append(el("div", { class: "kart" }, el("div", { class: "sekil-kap" }, el("img", { src: `sekiller/${s}.png`, alt: B20.sekil_aciklama[s] || s, loading: "lazy" })), el("p", { class: "not" }, B20.sekil_aciklama[s] || ""))));
    }]);
    parcalar.push(["Kanıtlar", "kanit", (p) => p.append(kanitlar(d))]);

    const cubuk = el("div", { class: "sekmeler2", role: "tablist", "aria-label": "Deney içeriği" }), govde = el("div");
    const ac = (j, odakla) => {
      const [, kimlik, yap] = parcalar[j], div = govde.children[j];
      if (!div.dataset.cizildi) { div.dataset.cizildi = 1; bekleyen = []; yap(div); requestAnimationFrame(() => { const b = bekleyen; bekleyen = []; b.forEach((x) => x()); }); }
      [...cubuk.children].forEach((x, m) => { x.classList.toggle("aktif", m === j); x.setAttribute("aria-selected", m === j); x.tabIndex = m === j ? 0 : -1; });
      [...govde.children].forEach((x, m) => x.classList.toggle("aktif", m === j));
      if (odakla) { cubuk.children[j].focus(); }
      history.replaceState(null, "", `#deneyler/${d.kod}${j ? "/" + kimlik : ""}`);
    };
    parcalar.forEach(([ad, kimlik], j) => {
      cubuk.append(el("button", { type: "button", role: "tab", id: "sekme-" + kimlik, "aria-controls": "parca-" + kimlik, onclick: () => ac(j) }, ad));
      govde.append(el("div", { class: "parca", role: "tabpanel", id: "parca-" + kimlik, "aria-labelledby": "sekme-" + kimlik }));
    });
    cubuk.onkeydown = (e) => {
      const j = [...cubuk.children].indexOf(document.activeElement), y = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (y && j >= 0) { e.preventDefault(); e.stopPropagation(); ac((j + y + parcalar.length) % parcalar.length, true); }
    };
    ana.append(cubuk, govde);
    ac(Math.max(0, parcalar.findIndex((p) => p[1] === altSekme)));
  }

  function ciz(kap, kod, altSekme) {
    kap.innerHTML = "";
    if (!B20) { kap.append(el("div", { class: "kart bos-durum" }, "veri/veri.js bulunamadı.")); return; }
    const d = kod && B20.deneyler.find((x) => x.kod.toLowerCase() === kod.toLowerCase());
    if (d) detay(kap, d, altSekme); else liste(kap);
  }
  function komsu(yon) {
    const sira = TEMA.flatMap((t) => t[2]), h = sira[sira.indexOf(location.hash.split("/")[1]) + yon];
    if (h) location.hash = "#deneyler/" + h;
  }
  return { ciz, komsu, TEMA };
})();
