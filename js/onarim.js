// ③ Sessiz veri bozulması: ZFS uçtan uca sağlama toplamı vs mdraid RAID-1 + ext4
"use strict";
(() => {
  const METIN = "ZFS her bloğun sağlama toplamını ebeveyninde saklar; bozulmayı fark edince doğru kopyayı bulur ve bozuk kopyayı onarır.";
  const N = 16;
  const parca = Array.from({ length: N }, (_, i) => METIN.slice(Math.round(i * METIN.length / N), Math.round((i + 1) * METIN.length / N)));
  let mod, diskler, beklenen, say, mesgul = false;

  function sifirla() {
    mod = $("on-mod").value;
    const adet = mod === "tek" ? 1 : 2;
    diskler = Array.from({ length: adet }, (_, i) => ({ ad: ["sda", "sdb"][i], cksum: 0, blok: parca.map((v) => ({ veri: v, bozuk: false })) }));
    beklenen = parca.map(ozet);                      // ebeveyn bloklarda saklanan sağlama toplamları
    say = { okuma: 0, tespit: 0, onarim: 0, sessiz: 0, eio: 0 };
    $("on-gunluk").innerHTML = ""; $("on-cikti").innerHTML = "<span class='kucuk'>Henüz okunmadı</span>";
    gunluk("on-gunluk", { zfs: "zpool create tank mirror sda sdb", md: "mdadm --create /dev/md0 --level=1 sda sdb && mkfs.ext4 /dev/md0", tek: "zpool create tank sda" }[mod], "bilgi-s");
    ciz();
  }

  function boz(kac = 1) {
    for (let k = 0; k < kac; k++) {
      // iki kopyası da sağlam bir blok seç (gerçekte iki diskte aynı bloğun bozulması çok nadirdir)
      const saglam = Array.from({ length: N }, (_, j) => j).filter((j) => diskler.every((x) => !x.blok[j].bozuk));
      const d = diskler[rastgele(diskler.length)], i = saglam.length ? saglam[rastgele(saglam.length)] : rastgele(N), b = d.blok[i];
      const j = rastgele(b.veri.length);
      let c; do { c = String.fromCharCode(97 + rastgele(26)); } while (c === b.veri[j]);
      b.veri = b.veri.slice(0, j) + c + b.veri.slice(j + 1);
      b.bozuk = b.veri !== parca[i];
    }
    gunluk("on-gunluk", `${kac} blokta sessiz bozulma oluştu (disk hiçbir hata bildirmedi)`, "uyar");
    ciz();
  }

  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

  async function oku() {
    if (mesgul) return; mesgul = true;
    const cikti = [];
    for (let i = 0; i < N; i++) {
      say.okuma++;
      const sira = mod === "tek" ? [0] : (i % 2 ? [1, 0] : [0, 1]);   // ayna: okumalar disklere dağıtılır
      let sonuc = null;
      const hatali = [];                                 // okunurken bozuk bulunan kopyalar
      for (const di of sira) {
        const b = diskler[di].blok[i];
        vurgula(di, i, "okunuyor"); await bekle(55);
        if (mod === "md") { sonuc = { veri: b.veri, sessiz: b.veri !== parca[i] }; break; }   // doğrulama YOK
        if (ozet(b.veri) === beklenen[i]) { sonuc = { veri: b.veri }; break; }
        diskler[di].cksum++; say.tespit++; hatali.push(di);
        gunluk("on-gunluk", `blok ${i}: ${diskler[di].ad} üzerinde sağlama toplamı UYUŞMADI (beklenen ${beklenen[i]}, okunan ${ozet(b.veri)})`, "kotu");
      }
      if (sonuc && mod === "zfs") {
        for (const di of hatali) {                       // yalnızca OKUNAN ve bozuk bulunan kopya onarılır
          const b = diskler[di].blok[i];
          {
            b.veri = sonuc.veri; b.bozuk = false; say.onarim++;
            gunluk("on-gunluk", `blok ${i}: doğru kopya diğer diskten okundu → ${diskler[di].ad} ONARILDI (self-healing)`, "iyi");
            ciz(); vurgula(di, i, "onarildi");
          }
        }
      }
      if (!sonuc) { say.eio++; cikti.push(`<span class="hata">[EIO]</span>`); gunluk("on-gunluk", `blok ${i}: sağlam kopya yok → uygulamaya G/Ç hatası (EIO) döndü; zpool status -v dosyayı 'kalıcı hata' olarak listeler`, "kotu"); }
      else if (sonuc.sessiz) { say.sessiz++; cikti.push(isaretle(sonuc.veri, parca[i])); }
      else cikti.push(sonuc.veri.replace(/</g, "&lt;"));
    }
    $("on-cikti").innerHTML = cikti.join("");
    if (mod === "md" && say.sessiz) gunluk("on-gunluk", `ext4 + mdraid: bozuk veri HİÇBİR HATA VERİLMEDEN uygulamaya teslim edildi!`, "kotu");
    else if (mod !== "md" && !say.eio) gunluk("on-gunluk", "Dosya baştan sona doğru okundu", "iyi");
    mesgul = false; ciz();
  }

  function isaretle(gelen, dogru) {
    return [...gelen].map((c, j) => (c !== dogru[j] ? `<span class="yanlis">${c}</span>` : c)).join("");
  }

  async function scrub() {
    if (mesgul) return; mesgul = true;
    if (mod === "md") {
      let uyumsuz = 0;
      for (let i = 0; i < N; i++) { vurgula(0, i, "okunuyor"); vurgula(1, i, "okunuyor"); await bekle(40); if (diskler[0].blok[i].veri !== diskler[1].blok[i].veri) uyumsuz++; }
      gunluk("on-gunluk", `echo check > /sys/block/md0/md/sync_action → mismatch_cnt=${uyumsuz}: kopyalar farklı ama HANGİSİNİN doğru olduğu bilinemiyor`, "uyar");
      if (uyumsuz) {
        let yayilan = 0;
        for (let i = 0; i < N; i++) {
          const a = diskler[0].blok[i], b = diskler[1].blok[i];
          if (a.veri !== b.veri) { if (a.bozuk) yayilan++; b.veri = a.veri; b.bozuk = a.bozuk; }
        }
        gunluk("on-gunluk", `echo repair → md birincil diski (sda) körü körüne ikinciye kopyaladı: ${yayilan} bozuk blok artık İKİ diskte de kalıcı!`, yayilan ? "kotu" : "uyar");
      }
    } else {
      let bulunan = 0, onarilan = 0;
      for (let i = 0; i < N; i++) {
        const iyi = diskler.find((d) => ozet(d.blok[i].veri) === beklenen[i]);
        for (const [di, d] of diskler.entries()) {
          vurgula(di, i, "okunuyor"); await bekle(35);
          if (ozet(d.blok[i].veri) !== beklenen[i]) {
            bulunan++; d.cksum++;
            if (iyi) { d.blok[i].veri = iyi.blok[i].veri; d.blok[i].bozuk = false; onarilan++; vurgula(di, i, "onarildi"); }
          }
        }
      }
      say.tespit += bulunan; say.onarim += onarilan;
      gunluk("on-gunluk", `zpool scrub tank → ${bulunan} bozuk blok bulundu, ${onarilan} onarıldı${bulunan - onarilan ? `, ${bulunan - onarilan} onarılamadı (yedeklilik yok)` : ""}`, bulunan === onarilan ? "iyi" : "kotu");
    }
    mesgul = false; ciz();
  }

  function vurgula(di, i, sinif) {
    const e = document.querySelector(`#on-diskler [data-k="${di}-${i}"]`);
    if (!e) return;
    e.classList.add(sinif);
    setTimeout(() => e.classList.remove(sinif), sinif === "onarildi" ? 1000 : 260);
  }

  function ciz() {
    const goster = $("on-goster").checked;
    const kap = $("on-diskler"); kap.innerHTML = "";
    kap.style.gridTemplateColumns = diskler.length === 1 ? "1fr" : "1fr 1fr";
    diskler.forEach((d, di) => {
      const bl = el("div", { class: "bloklar" });
      d.blok.forEach((b, i) => bl.append(el("div", { class: "blok" + (b.bozuk && goster ? " bozuk-goster" : ""), "data-k": `${di}-${i}`, title: `blok ${i}` },
        b.veri.trim() || "·", el("span", { class: "cs" }, mod === "md" ? "sağlama yok" : `cs ${ozet(b.veri)}`))));
      kap.append(el("div", { class: "on-disk" }, el("h4", {}, el("span", {}, `${d.ad}`), el("span", {}, mod === "md" ? "" : `CKSUM: ${d.cksum}`)), bl));
    });
    const gizli = diskler.reduce((t, d) => t + d.blok.filter((b) => b.bozuk).length, 0);
    istatistikYaz("on-ist", [
      ["Sistem", { zfs: "ZFS mirror", md: "RAID-1 + ext4", tek: "ZFS tek disk" }[mod]],
      ["Diskte bozuk blok (gerçek)", goster ? gizli : "<span class='kucuk'>gizli</span>"],
      ["Okunan blok", say.okuma],
      ["Fark edilen bozulma", mod === "md" ? "<span class='kotu-yazi'>fark edemiyor</span>" : say.tespit],
      ["Otomatik onarılan", say.onarim],
      ["Sessizce bozuk teslim edilen", say.sessiz ? `<span class='kotu-yazi'>${say.sessiz}</span>` : 0],
      ["Uygulamaya bildirilen okuma hatası", say.eio],
    ]);
  }

  $("on-mod").addEventListener("change", sifirla);
  $("on-boz").addEventListener("click", () => boz(1));
  $("on-boz5").addEventListener("click", () => boz(5));
  $("on-oku").addEventListener("click", oku);
  $("on-scrub").addEventListener("click", scrub);
  $("on-goster").addEventListener("change", ciz);
  sifirla();
  if (DEMO) { boz(5); $("on-goster").checked = true; ciz(); oku(); }
})();
