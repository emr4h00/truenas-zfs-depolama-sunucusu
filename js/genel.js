// Ana sayfa: tıklanabilir sunucu, dört temel soru ve yanıtı, başarım ölçümleri, laboratuvar
"use strict";
const GenelSayfa = (() => {
  // her deney için tek cümlelik sonuç (ölçülen bulgularla aynı)
  const OZ = {
    H1: "Tarama yükünde ARC, LRU'dan 13,9 puan daha yüksek isabet sağladı ve kuramsal en iyiye (OPT) 0,1 puan yaklaştı.",
    H2: "Copy-on-write, yazma sırasına uymayan diskte bile olası çökme durumlarının tamamında tutarlı kaldı.",
    E00b: "Ham disk yaklaşık 1 900 MiB/s okuyor, 100–190 MiB/s yazıyor. Diğer bütün hızlar bu tavanın altında okunmalı.",
    E01: "Parite arttıkça dayanıklılık artıyor, kapasite verimi %92'den %55'e iniyor.",
    E02: "lz4 günlük dosyalarını 3,55 kat küçültüyor ve neredeyse bedava. gzip-9 çok daha fazla işlemci harcıyor.",
    E03: "Yanlış recordsize, 4K rastgele yazmayı 238 kat yavaşlattı.",
    E04: "Aynı dosyanın ikinci okuması RAM'den geldi: 1 796 MiB/s yerine 7 314 MiB/s.",
    E05: "sync=disabled 7,8 kat hızlı, ama elektrik kesilirse onaylanmış veriyi kaybettirebilir. SLOG daha güvenli bir hızlandırma sağlar.",
    E06: "Şifrelenen 3 000 dosyanın tamamı tek rollback ile 0,12 saniyede geri geldi; içerik SHA-256 ile doğrulandı.",
    E07: "ext4, 512 parçanın 289'unda yanlış veriyi hata vermeden teslim etti. ZFS hiç yanlış veri vermedi; yedekli düzenlerde hepsini onardı.",
    E08: "RAIDZ2 iki disk kaybında verinin tamamını doğru okudu. Yeni diske yalnızca dolu 1,5 GiB, 12–21 saniyede kopyalandı.",
    E09: "AES-GCM, CCM'nin yaklaşık iki katı hızda okudu. Artımlı yedekleme 23 MiB göndererek 0,3 saniyede bitti.",
    E10: "Dedup 2,5 kat kazandırdı ama kayıt başına 191 bayt RAM istedi. Blok klonlama tablo tutmadan aynı işi 0,3 saniyede yaptı.",
    E11: "Gücü aniden kesilen sunucuda, fsync ile onaylanmış 2 574 kaydın hiçbiri kaybolmadı; havuz 0,18 saniyede açıldı.",
    E12: "Tek ölçümle bulunan 16 değerin 13'ü, beş tekrarın %95 güven aralığında kaldı. Düzenler arasındaki hız farkları ise anlamlı çıkmadı.",
    E13: "Yavaş yazmada işlem grupları yaklaşık 5 saniyede bir diske iniyor. Disk yetişemezse ZFS yazmayı durdurmadan yavaşlatıyor.",
  };
  // günlük dille: bu sonuç neden önemli?
  const NEDEN = {
    H1: "Bu, derste görülen sayfa değiştirme probleminin gerçek bir uygulaması. Yedekleme gibi bir kez okunan büyük işler, LRU'da sık kullanılan verileri önbellekten atar.",
    H2: "Elektrik her an kesilebilir. Model, yazmaların diske ulaşabileceği bütün sıraları tek tek dener; sonuç şansa bağlı değildir.",
    E00b: "Sayıların nerede ZFS'den, nerede bilgisayarın diskinden kaynaklandığını ayırmak için önce diskin kendi sınırı ölçüldü.",
    E01: "Daha çok dayanıklılık, daha az kullanılabilir alan demektir. Kaç disk kaybına dayanmak istediğinizi bilirseniz düzen de belli olur.",
    E02: "Sıkıştırma hem yer hem disk trafiği kazandırır. Asıl soru, bunun için harcanan işlemci süresine değip değmediğidir.",
    E03: "Veritabanı gibi küçük parçalar yazan programlarda yanlış ayar, 4 KiB'lık bir değişiklik için diske yüzlerce KiB yazdırır.",
    E04: "Sık okunan veri RAM'den gelirse disk beklenmez. Bu yüzden ZFS sunucusunda ilk yatırım RAM olmalı.",
    E05: "Bir program \"kaydettim\" dediğinde verinin gerçekten diskte olması gerekir. Bu güvencenin bir hız bedeli vardır.",
    E06: "Fidye yazılımı dosyaları şifrelese de salt okunur snapshot'a dosya sistemi üzerinden dokunamaz. Yönetici yetkisi ele geçirilirse bu koruma yetmez; ayrı bir yedek yine gerekir.",
    E07: "Bozuk dosyayı hatasız okumak, hata almaktan daha tehlikelidir: yedeğe de bozuk hâli gider ve kimse fark etmez.",
    E08: "Disk bozulunca hizmet durmaz. Yalnızca dolu kısım kopyalandığı için korumasız geçen süre de kısalır.",
    E09: "Şifreli veri, anahtarı karşı tarafa vermeden başka bir sunucuya yedeklenebilir.",
    E10: "Aynı veriyi bir kez saklamanın iki yolu var. Dosya kopyaları için blok klonlama yeterli; dedup bol RAM ve çok tekrar ister.",
    E11: "Onaylanan kayıtlar kesintide korunmalıdır. Onaylatılmayan son birkaç saniye kaybolabilir, ama dosya ortasından bozulmaz.",
    E12: "Tek ölçüm şans eseri iyi ya da kötü çıkabilir. Tekrar, hangi sonuca güvenilebileceğini gösterir.",
    E13: "Yazmalar önce bellekte toplanır, sonra topluca diske iner. Elektrik kesilince kaybolabilecek sürenin kaynağı budur.",
  };

  function sema() {
    const kutu = (x, y, w, h, s = "kutu2") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" class="${s}"/>`;
    const yazi = (x, y, t, s = "", b = 13, o = "middle") => `<text x="${x}" y="${y}" font-size="${b}" text-anchor="${o}" class="${s}">${t}</text>`;
    const arac = [["orkestra.py", "deneyleri sırayla çalıştırır"], ["truenas_api.py", "sunucuyu API ile yönetir"], ["canli_panel.py", "canlı izleme"], ["Hyper-V betikleri", "disk söker, fişi çeker"]];
    return `<svg viewBox="0 0 900 330" class="sema" role="img" aria-label="Windows ana makinedeki betikler, Hyper-V üzerindeki TrueNAS sanal makinesini ve disklerini yönetir">
      ${kutu(1, 1, 898, 328, "kutu1")}
      ${yazi(20, 30, "Dizüstü bilgisayar · Windows 11 Pro, i5-1135G7, 24 GB RAM", "kalin", 14, "start")}
      ${arac.map(([a, b], i) => kutu(20, 50 + i * 66, 260, 54) + yazi(36, 73 + i * 66, a, "kalin", 14, "start") + yazi(36, 92 + i * 66, b, "ince", 13, "start")).join("")}
      <path d="M288 178H352" stroke="var(--mavi)" stroke-width="2"/><path d="m350 172 10 6-10 6z" fill="var(--mavi)"/>
      ${kutu(366, 50, 514, 252, "kutu2")}
      ${yazi(386, 78, "TrueNAS SCALE 25.10.8 · Hyper-V sanal makinesi", "kalin", 14, "start")}
      ${yazi(386, 98, "OpenZFS 2.3.9, Linux 6.12, 4 işlemci, 8 GiB RAM", "ince", 13, "start")}
      ${Array.from({ length: 8 }, (_, i) => kutu(386 + i * 59.5, 116, 52, 74, "kutu1") + `<rect x="${396 + i * 59.5}" y="128" width="32" height="26" rx="3" fill="var(--s-mavi)"/>` + yazi(412 + i * 59.5, 177, "10 GiB", "", 12.5)).join("")}
      ${yazi(386, 212, "Sekiz veri diski", "ince", 13, "start")}
      ${[["SLOG, 3 GiB", "var(--s-bakir)"], ["L2ARC, 6 GiB", "var(--s-turkuaz)"], ["Sistem, 32 GiB", "var(--s-gri)"]].map(([t, r], i) => kutu(386 + i * 160, 232, 150, 48, "kutu1") + `<rect x="${398 + i * 160}" y="246" width="20" height="20" rx="3" fill="${r}"/>` + yazi(428 + i * 160, 261, t, "", 13.5, "start")).join("")}
    </svg>`;
  }

  // Açılıştaki tıklanabilir sunucu: E08'de ölçülen davranışın modeli
  function sunucu() {
    const D = ["sdb", "sdc", "sdd", "sde", "sdf", "sdg"].map((ad) => ({ ad, durum: "ONLINE" })), rozet = el("div", { class: "r" }), metin = el("p", { "aria-live": "polite" });
    const parca = B20.deneyler.find((d) => d.kod === "E08").kayitlar.find((r) => r.asama === "2_disk_arizali");
    const tak = dugme("Diskleri geri tak", () => { D.forEach((d) => { d.durum = "ONLINE"; }); guncelle(); }, { simge: "yenile" });
    const kasa = Kasa.ciz({ ad: "Veri diskleri", alt: "RAIDZ2, 6 disk", diskler: D },
      [["sdj", "SLOG"], ["sdk", "L2ARC"], ["sdh", "Sıcak yedek"], ["sdi", "Yedek havuzu"]].map(([ad, alt]) => ({ ad, alt, durum: "ONLINE" })), { tikla: (d) => { d.durum = d.durum === "ONLINE" ? "REMOVED" : "ONLINE"; guncelle(); } });
    const yuvalar = [...kasa.querySelectorAll("button.yuva")];
    function guncelle() {
      D.forEach((d, i) => Kasa.durumla(yuvalar[i], d));
      const yok = D.filter((d) => d.durum !== "ONLINE").map((d) => d.ad), n = yok.length, durum = n > 2 ? "UNAVAIL" : n ? "DEGRADED" : "ONLINE";
      rozet.textContent = durum; rozet.className = "r " + durum; tak.hidden = !n;
      metin.innerHTML = [`Havuz sağlıklı. <b>Bir diske tıklayıp sökün</b> ve ne olduğuna bakın.`,
        `<b>${yok[0]} söküldü, veri okunuyor.</b> Eksik parçalar pariteden hesaplanıyor. Bir disk daha sökebilirsiniz.`,
        `<b>İki disk yok, veri hâlâ doğru.</b> Gerçek sunucuda da ${parca.toplam_parca} parçanın ${parca.dogru_parca}'si doğru okundu. Ama artık koruma kalmadı.`][n] || `<b>${n} disk yok, havuz açılamaz.</b> RAIDZ2 en çok iki kayba dayanır. Bu yüzden ayrıca yedek havuzu var.`;
    }
    guncelle();
    return el("div", {}, kasa, el("div", { class: "kasa-durum" }, rozet, metin, tak));
  }

  function ciz(kap) {
    if (!B20) return;
    const D = (k) => B20.deneyler.find((x) => x.kod === k), kayit = B20.deneyler.reduce((a, d) => a + (d.kayitlar ? d.kayitlar.length : 0), 0);
    const V = (re) => (B20.vurgular.find((v) => re.test(v.ad)) || {}).deger || "—", e00 = B20.sistem.e00 || {};
    kap.append(el("div", { class: "acilis bant" },
      el("div", {}, el("h1", {}, "TrueNAS ile ZFS depolama sunucusu"),
        el("p", { class: "ozet" }, "Bir dosya sistemi verinizi bozulmadan, saldırıdan, disk arızasından ve elektrik kesintisinden koruyabilir mi? Gerçek bir sunucu kuruldu, hepsi denendi ve ölçüldü."),
        el("div", { class: "dugmeler" }, el("a", { class: "dugme birincil", href: "#deneyler" }, "Deneyleri incele"), dugme("Turu başlat", () => Tur.basla(), { simge: "oynat" }), el("a", { class: "dugme", href: "#canli" }, ikon("nabiz"), "Canlı izleme"))),
      sunucu()));

    // --- veri güvende mi: E07 büyük, öbür üçü kart
    const ext4 = D("E07").kayitlar.find((r) => r.senaryo === "ext4_veri_bloklari"), zfs = D("E07").kayitlar.find((r) => r.senaryo === "zfs_mirror");
    const pano = (ad, r) => el("div", {}, el("h3", {}, ad, el("b", { class: r.son_farkli_mib ? "kotu-yazi" : "iyi-yazi" }, r.son_farkli_mib ? `${sayi(r.son_farkli_mib)} yanlış` : "hepsi doğru")), el("div", { html: Mini.waffle(r.son_farkli_mib, 512, 32, `${ad}: 512 parçanın ${r.son_farkli_mib} tanesi yanlış`) }));
    kap.append(el("section", { class: "bolum", style: "margin-top:44px" }, el("div", { class: "bolum-bas" }, el("h2", {}, "Bozuk diskten okunan dosyanın ne kadarı yanlış?")),
      el("div", { class: "karsi" }, pano("ext4", ext4), pano("ZFS mirror", zfs),
        el("div", { class: "yanit-metin" }, el("b", {}, `${sayi(ext4.son_farkli_mib)} / 512`), el("p", {}, "ext4 bu kadar parçayı hiçbir hata vermeden yanlış teslim etti. ZFS bozukları tanıdı ve öbür diskten onardı."), el("a", { class: "dugme", href: "#deneyler/E07" }, "E07 deneyini aç"))),
      el("p", { class: "kunye" }, "Her kare 512 MiB'lık dosyanın 1 MiB'lık bir parçası. Kareler miktarı gösterir, bozuk parçaların dosyadaki yerini değil.")));
    kap.append(el("section", { class: "bolum" }, el("div", { class: "bolum-bas" }, el("h2", {}, "Saldırı, arıza ve elektrik kesintisinde ne oldu?")),
      el("div", { class: "uclu", style: "margin-top:0" }, kart("E06", "Fidye yazılımı girdi"), kart("E08", "İki disk birden bozuldu"), kart("E11", "Fiş çekildi"))));

    // --- hız ve alan
    const satir = (kod, d, b, a) => el("a", { class: "oran-satir", href: "#deneyler/" + kod }, el("b", {}, d), el("span", { class: "a" }, el("strong", {}, b), a), Mini.ciz(kod), el("em", {}, kod));
    kap.append(el("section", { class: "bolum" }, el("div", { class: "bolum-bas" }, el("h2", {}, "Hızı ve alanı ne değiştiriyor?"), el("a", { href: "#deneyler" }, "Bütün deneyler")),
      satir("E04", V(/ARC sıcak/), "RAM'den okumak", "Aynı dosyanın ikinci okuması diske hiç gitmeden ARC önbelleğinden gelir."),
      satir("E03", "238×", "Yanlış kayıt boyutu", "4 KiB yazan bir programda recordsize 1M seçilirse yazma bu kadar yavaşlar."),
      satir("E02", V(/lz4/), "lz4 sıkıştırması", "Sunucu günlükleri bu oranda küçülür; medya dosyasında kazanç yoktur."),
      satir("H1", V(/LRU/).replace(" puan", ""), "puan daha yüksek isabet", "Tek seferlik büyük okumalarda ARC, derste gördüğümüz LRU'yu geçer."),
      el("p", { class: "not", html: "Hız ölçümleri tek bir SSD üzerindeki sanal disklerle alındı. Oranlara bakın, mutlak MiB/s değerlerini gerçek sunucuya genellemeyin; <a href=\"#deneyler/E12\">E12</a> bu belirsizliği ölçüyor." })));

    kap.append(el("section", { class: "bolum" }, el("div", { class: "bolum-bas" }, el("h2", {}, "Nasıl yapıldı?"), el("p", {}, "Her deney havuzu sıfırdan kurar, ölçer, ham sonucu dosyaya yazar ve havuzu siler.")), el("div", { html: sema() }),
      el("p", { class: "kunye" }, `13 deney, 2 algoritma modeli, 1 taban ölçümü · ${sayi(kayit)} ham ölçüm kaydı · TrueNAS ${e00.truenas_surum || ""}`)));
    kap.append(el("div", { class: "bolum" }, el("details", { class: "kart" }, el("summary", {}, "Bulguların yazılı özeti"),
      el("div", { class: "metin genis iki-sutun", html: B20.metinler.OZET.replace(/<p><b>Başlıca bulgular\.<\/b><\/p>/, "") }))));
  }
  // deney kartı: üstte ölçümün küçük grafiği, altta soru ve yanıt
  const kart = (kod, baslik) => el("a", { class: "deney-kart", href: "#deneyler/" + kod }, el("div", { class: "g" }, Mini.ciz(kod)), el("div", { class: "b" }, baslik, el("span", {}, kod)), el("div", { class: "c" }, OZ[kod] || ""));
  return { ciz, kart, OZ, NEDEN };
})();
