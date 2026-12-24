// Simülatör rehberi: her simülatörde "sıradaki adım" kutusu. Adımlar gerçek düğmelere basar.
"use strict";
(() => {
  const bas = (id) => $(id).click();
  const sec = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event("change")); };
  const disk = (i) => document.querySelectorAll("#rz-diskler .disk")[i].click();
  // [başlık, açıklama, düğme yazısı, eylem]
  const ADIM = {
    raidz: [
      ["Kayıt yazın", "Her kayıt farklı renkte. Çizgili kutular parite: eksik veriyi hesaplamaya yarar.", "10 kayıt yaz", () => { sec("rz-tur", "raidz2"); bas("rz-yaz10"); }],
      ["İki diski bozun", "Havuz DEGRADED olur ama okunamayan kayıt sayısı 0 kalır; RAID-Z2 iki kayba dayanır.", "İki diski boz", () => { disk(1); disk(4); }],
      ["Diskleri değiştirin", "Yeni diske yalnızca dolu bloklar yazılır (resilver). E08'de 1,5 GiB için 12–21 saniye sürdü.", "Diskleri değiştir", () => { disk(1); setTimeout(() => disk(4), 1700); }],
      ["Sınırı aşın", "Aynı anda üç disk giderse veri kaybolur. Bu yüzden disk düzeni yedeklemenin yerini tutmaz.", "Üç diski boz", () => { bas("rz-sifirla"); bas("rz-yaz10"); disk(0); disk(2); disk(5); }],
    ],
    cow: [
      ["Snapshot alın", "Hiçbir blok kopyalanmaz, yalnızca kök işaretçisi saklanır. Bloklar turkuaza döner: hem güncel ağaç hem snapshot kullanıyor.", "Snapshot al", () => bas("cow-snap")],
      ["Veriyi değiştirin", "Üç yeni blok boş yere yazılır (veri, dolaylı blok, kök). Eski bloklar bakır rengine döner; snapshot onları tutar.", "Üç kez değiştir", () => { bas("cow-yaz"); bas("cow-yaz"); bas("cow-yaz"); }],
      ["Geri dönün", "Kök işaretçisi eski ağaca çevrilir. E06'da şifrelenen 3 000 dosya böyle 0,12 saniyede geri geldi.", "Geri dön", () => bas("cow-geri")],
    ],
    onarim: [
      ["ZFS'de blok bozun", "Diskler hata bildirmez. Bozulan bloklar kırmızı gösterilir; sistem bunu henüz bilmiyor.", "5 blok boz", () => { sec("on-mod", "zfs"); if (!$("on-goster").checked) bas("on-goster"); bas("on-boz5"); }],
      ["Dosyayı okuyun", "ZFS okuduğu her bloğu sağlama toplamıyla karşılaştırır, bozuksa öbür diskten okur ve onarır. Metin doğru çıkar.", "Dosyayı oku", () => bas("on-oku")],
      ["Okunmayan kopyaları onarın", "Okuma yalnızca bir kopyaya baktığı için bazı bozuklar kalabilir. Scrub hepsini denetler.", "Scrub çalıştır", () => bas("on-scrub")],
      ["Aynısını klasik RAID-1'de deneyin", "Sağlama toplamı yok: bozuk harfler hiçbir hata verilmeden metne karışır.", "RAID-1'de boz ve oku", () => { sec("on-mod", "md"); bas("on-boz5"); bas("on-boz5"); bas("on-oku"); }],
    ],
    arc: [
      ["Tek seferlik taramayı izleyin", "LRU gri kutularla dolar: bir daha okunmayacak sayfalar sık kullanılanları atar. ARC sık kullanılanları korur.", "Taramayı başlat", () => { sec("arc-yuk", "tarama"); if (!/Duraklat/.test($("arc-basla").textContent)) bas("arc-basla"); }],
      ["Popülerlik yükünü deneyin", "Bazı sayfalar çok, çoğu az istenir. ARC burada da öndedir; H1 modelinde 1 000 blokluk önbellekte fark 8,3 puan.", "Zipf yüküne geç", () => { sec("arc-yuk", "zipf"); if (!/Duraklat/.test($("arc-basla").textContent)) bas("arc-basla"); }],
      ["Çalışma kümesini kaydırın", "Kullanılan sayfalar aniden değişir. Yeni küme önbelleğe sığdığında iki algoritma neredeyse aynı sonucu verir; ARC her yükte üstün değildir.", "Kaymaya geç", () => { sec("arc-yuk", "faz"); if (!/Duraklat/.test($("arc-basla").textContent)) bas("arc-basla"); }],
    ],
  };
  for (const kutu of document.querySelectorAll(".rehber")) {
    const A = ADIM[kutu.dataset.sim];
    let i = 0;
    const ciz = () => {
      if (i >= A.length) {
        kutu.replaceChildren(el("div", {}, el("div", { class: "b" }, "Rehber bitti"), el("div", { class: "a" }, "Aşağıdaki araçlarla kendi denemenizi yapabilirsiniz.")), el("div", { class: "dugmeler" }, dugme("Baştan başla", () => { i = 0; ciz(); }, { simge: "yenile" })));
        return;
      }
      const [b, a, d, f] = A[i];
      kutu.replaceChildren(el("div", {}, el("div", { class: "no" }, `Adım ${i + 1} / ${A.length}`), el("div", { class: "b" }, b), el("div", { class: "a" }, a)),
        el("div", { class: "dugmeler" }, dugme(d, (e) => { f(); e.currentTarget.classList.remove("birincil"); kutu.querySelector(".sonraki").classList.add("birincil"); }, { sinif: "birincil" }), dugme(i + 1 < A.length ? "Sonraki adım" : "Bitir", () => { i++; ciz(); }, { sinif: "sonraki" })));
    };
    ciz();
  }
})();
