// ① Havuz topolojisi & RAID-Z: değişken genişlikli şerit, parite, padding, arıza ve resilver
"use strict";
(() => {
  const SATIR = 24;                      // her diskte gösterilen sektör sayısı
  const PARITE = { stripe: 0, mirror: 0, raidz1: 1, raidz2: 2, raidz3: 3 };
  let tur, n, diskler, kayitlar, sonraki, kayitNo;

  function sifirla() {
    tur = $("rz-tur").value;
    n = +$("rz-n").value;
    const minimum = { stripe: 1, mirror: 2, raidz1: 2, raidz2: 3, raidz3: 4 }[tur];
    if (n < minimum) { n = minimum; $("rz-n").value = n; }
    $("rz-n-d").textContent = n;
    diskler = Array.from({ length: n }, (_, i) => ({ ad: `sd${String.fromCharCode(98 + i)}`, ariza: false, hucre: Array(SATIR).fill(null) }));
    kayitlar = []; sonraki = 0; kayitNo = 0;
    $("rz-gunluk").innerHTML = "";
    gunluk("rz-gunluk", `zpool create tank ${tur === "stripe" ? "" : tur + " "}${diskler.map((d) => d.ad).join(" ")}`, "bilgi-s");
    ciz();
  }

  // Bir kaydı (s veri sektörü) yerleştir: RAID-Z tahsis kuralı
  function kayitYaz(s) {
    const p = PARITE[tur];
    const [renk, t0] = [[206, 38], [170, 29], [234, 50], [190, 33], [256, 54], [158, 28], [218, 44], [272, 48]][kayitNo % 8], ton = t0 - 7 * (Math.floor(kayitNo / 8) % 2);   // soğuk tonlar: kırmızı yalnızca arıza demek
    const k = { no: ++kayitNo, s, renk, ton, sektor: [] };
    let dizi = [];
    if (tur === "mirror") {
      const satir = Math.ceil(sonraki / n);
      if (satir + s > SATIR) return false;
      for (let r = 0; r < s; r++) for (let d = 0; d < n; d++) dizi.push({ disk: d, satir: satir + r, tip: "D", i: r });
      sonraki = (satir + s) * n;
    } else {
      const genislik = n - p;                    // veri sütunu sayısı
      const satirSayisi = Math.ceil(s / genislik);
      const liste = [];
      let kalan = s, di = 0;
      for (let r = 0; r < satirSayisi; r++) {
        const buSatir = Math.min(genislik, kalan);
        for (let j = 0; j < p; j++) liste.push({ tip: "P", i: r, satir_grubu: r });
        for (let j = 0; j < buSatir; j++) liste.push({ tip: "D", i: di++, satir_grubu: r });
        kalan -= buSatir;
      }
      // RAID-Z: toplam tahsis (p+1)'in katına yuvarlanır → padding
      if (p > 0) while (liste.length % (p + 1)) liste.push({ tip: "X", satir_grubu: satirSayisi - 1 });
      if (sonraki + liste.length > n * SATIR) return false;
      liste.forEach((x, j) => {
        const konum = sonraki + j;
        dizi.push({ ...x, disk: konum % n, satir: Math.floor(konum / n) });
      });
      sonraki += liste.length;
    }
    for (const x of dizi) {
      diskler[x.disk].hucre[x.satir] = { kayit: k, tip: x.tip, grup: x.satir_grubu ?? x.i };
      k.sektor.push(x);
    }
    kayitlar.push(k);
    return true;
  }

  // Bir kayıt okunabilir mi? (arızalı disklerdeki sektörleri say)
  function okunabilir(k) {
    const p = PARITE[tur];
    if (tur === "mirror") {
      const satirlar = new Set(k.sektor.map((x) => x.satir));
      return [...satirlar].every((r) => k.sektor.some((x) => x.satir === r && !diskler[x.disk].ariza));
    }
    if (tur === "stripe") return k.sektor.every((x) => !diskler[x.disk].ariza);
    // RAID-Z: her satır grubunda kaybolan (veri+parite) sektör sayısı ≤ p olmalı
    const gruplar = {};
    for (const x of k.sektor) {
      if (x.tip === "X") continue;
      gruplar[x.satir_grubu] = (gruplar[x.satir_grubu] || 0) + (diskler[x.disk].ariza ? 1 : 0);
    }
    return Object.values(gruplar).every((kayip) => kayip <= p);
  }

  function durum() {
    const ariza = diskler.filter((d) => d.ariza).length;
    if (!ariza) return "ONLINE";
    const tolerans = tur === "mirror" ? n - 1 : PARITE[tur];
    return ariza <= tolerans ? "DEGRADED" : "FAULTED";
  }

  function ciz() {
    const kap = $("rz-diskler");
    kap.innerHTML = "";
    diskler.forEach((d, di) => {
      const h = el("div", { class: "hucreler", style: `--satir:${SATIR}` });
      d.hucre.forEach((c) => {
        if (!c) return h.append(el("div", { class: "hucre" }));
        const kayip = d.ariza ? false : !okunabilir(c.kayit);
        const e = el("div", { class: `hucre ${c.tip}${c.yeni ? " R" : ""}${kayip ? " kayip" : ""}`, style: `--h:${c.kayit.renk};--l:${c.kayit.ton}%`, title: `kayıt #${c.kayit.no} · ${c.tip === "D" ? "veri" : c.tip === "P" ? "parite" : "doldurma"}` },
          c.tip === "X" ? "·" : c.tip === "P" ? "P" : String(c.kayit.no % 100));
        c.yeni = false;
        h.append(e);
      });
      const disk = el("button", { type: "button", class: "disk" + (d.ariza ? " ariza" : ""), "aria-label": `${d.ad}: ${d.ariza ? "bozuk, değiştirmek için tıklayın" : "sağlam, bozmak için tıklayın"}`, onclick: () => { diskTikla(di); kap.children[di]?.focus(); } },
        el("div", { class: "bas" }, el("span", { class: "led" }), d.ad), h);
      kap.append(disk);
    });
    // İstatistikler
    const p = tur === "mirror" ? 0 : PARITE[tur];
    const teorikVerim = tur === "mirror" ? 1 / n : (n - p) / n;
    let veri = 0, parite = 0, dolgu = 0;
    for (const d of diskler) for (const c of d.hucre) if (c) c.tip === "D" ? veri++ : c.tip === "P" ? parite++ : dolgu++;
    if (tur === "mirror") { const tek = veri / n; parite = veri - tek; veri = tek; }
    const toplam = veri + parite + dolgu;
    const okunamayan = kayitlar.filter((k) => !okunabilir(k)).length;
    const tolerans = tur === "mirror" ? n - 1 : PARITE[tur];
    istatistikYaz("rz-ist", [
      ["Düzen", `${{ stripe: "Stripe", mirror: "Mirror", raidz1: "RAID-Z1", raidz2: "RAID-Z2", raidz3: "RAID-Z3" }[tur]} · ${n} disk`],
      ["Dayandığı disk kaybı", `${tolerans} disk`],
      ["Kuramsal kapasite verimi", yuzde(teorikVerim)],
      ["Gerçekleşen verim", toplam ? yuzde(veri / toplam) : "—"],
      ["Parite sektörü", parite],
      ["Doldurma sektörü", dolgu],
      ["Yazılan kayıt", kayitlar.length],
      ["Okunamayan kayıt", okunamayan ? `<span class="kotu-yazi">${okunamayan}</span>` : "0"],
    ]);
    const dr = durum();
    $("rz-durum").textContent = dr; $("rz-durum").className = "durum " + dr;
    const kucuk = kayitlar.length && dolgu / Math.max(toplam, 1) > 0.15;
    $("rz-uyari").innerHTML = dr === "FAULTED" ? "Dayanma sınırı aşıldı: bozuk disklere düşen kayıtlar kalıcı olarak kayboldu. Sıfırlayıp yeniden deneyin."
      : dr === "DEGRADED" ? "Disk eksik, ama verinin tamamı pariteden hesaplanarak okunabiliyor. Bozuk diske tıklayıp yenisiyle değiştirin."
      : kucuk ? "Küçük kayıtlar RAID-Z'de çok parite ve doldurma ister; bu ek yük E01'de ölçüldü." : "";
  }

  function diskTikla(i) {
    const d = diskler[i];
    if (!d.ariza) {
      d.ariza = true;
      gunluk("rz-gunluk", `${d.ad} ARIZALANDI (FAULTED) → havuz ${durum()}`, "kotu");
      ciz();
      return;
    }
    if (durum() === "FAULTED") {
      gunluk("rz-gunluk", "Havuz FAULTED: tolerans aşıldığı için kayıp veri yeniden üretilemez → yedekten (zfs receive) geri yükleme gerekir. 'Sıfırla' ile yeniden başlayın.", "kotu");
      return;
    }
    // Değiştir + resilver: YALNIZCA tahsisli (canlı) sektörler yeniden yazılır
    const yeniAd = d.ad + "'";
    gunluk("rz-gunluk", `zpool replace tank ${d.ad} ${yeniAd}  → resilver başladı`, "uyar");
    const dolu = d.hucre.map((c, r) => (c ? r : -1)).filter((r) => r >= 0);
    d.ariza = false; d.ad = yeniAd;
    const yedek = d.hucre.slice(); d.hucre = Array(SATIR).fill(null);
    let j = 0;
    const adim = () => {
      if (j >= dolu.length) {
        gunluk("rz-gunluk", `resilver tamam: ${dolu.length}/${SATIR} sektör yeniden yazıldı (%${Math.round(100 * dolu.length / SATIR)}). Klasik RAID diskin tamamını yeniden yazardı.`, "iyi");
        return ciz();
      }
      const r = dolu[j++];
      d.hucre[r] = { ...yedek[r], yeni: true };
      ciz();
      setTimeout(adim, 70);
    };
    adim();
  }

  function yaz(adet = 1) {
    if (durum() === "FAULTED") { gunluk("rz-gunluk", "Havuz FAULTED: yazma yapılamaz", "kotu"); return; }
    for (let i = 0; i < adet; i++) {
      const rs = $("rz-rs").value;
      const s = rs === "rnd" ? [1, 2, 3, 4, 6, 8, 12][rastgele(7)] : +rs;
      if (!kayitYaz(s)) { gunluk("rz-gunluk", "Havuz doldu", "uyar"); break; }
      gunluk("rz-gunluk", `kayıt #${kayitNo}: ${s} veri sektörü yazıldı`);
    }
    ciz();
  }

  $("rz-tur").addEventListener("change", sifirla);
  $("rz-n").addEventListener("input", sifirla);
  $("rz-yaz").addEventListener("click", () => yaz(1));
  $("rz-yaz10").addEventListener("click", () => yaz(10));
  $("rz-sifirla").addEventListener("click", sifirla);
  sifirla();
  yaz(6);
  if (DEMO) { yaz(10); diskTikla(1); diskTikla(4); }
})();
