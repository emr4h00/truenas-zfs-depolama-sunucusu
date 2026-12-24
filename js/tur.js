// Rehberli tur: projeyi 10 durakta anlatan sıralı gezinti. Ok tuşları ve kumanda (PageUp/PageDown) çalışır.
"use strict";
const Tur = (() => {
  const DURAK = [
    ["#genel", "Proje ne yapıyor?", "ZFS'nin koruma iddiaları gerçek bir TrueNAS sunucusunda ölçüldü. Laboratuvar bir dizüstündeki sanal makine; deneyler betiklerle çalışıyor ve yeniden üretilebiliyor."],
    ["#deneyler/E07", "Disk yanlış veri verirse", "En önemli sonuç: ext4, 1 MiB'lık 512 parçanın 289'unda yanlış veriyi hiçbir hata vermeden teslim etti. ZFS'de yanlış teslim edilen parça yok."],
    ["#onarim", "Onarımı canlı gösterin", "Rehberdeki düğmelerle blok bozun ve dosyayı okuyun. ZFS bozuk kopyayı sağlama toplamıyla tanır, sağlam diskten onarır; RAID-1 fark etmez."],
    ["#deneyler/E06", "Fidye yazılımından dönüş", "3 000 dosya şifrelendi. Snapshot'a dönüş 0,12 saniye sürdü, çünkü veri kopyalanmadı; yalnızca kök işaretçisi eski ağaca çevrildi."],
    ["#deneyler/E11", "Fişi çekilen sunucu", "fsync ile onaylanan 2 574 kaydın hiçbiri kaybolmadı. Onaylanmayan yazmaların son 2,65 saniyesi gitti, ama dosya ortasından bozulmadı."],
    ["#arc", "Derste gördüğümüz sayfa değiştirme", "LRU tek seferlik taramada sık kullanılan sayfaları atıyor. ARC ayrı listelerle bunu önlüyor; H1 modelinde fark 13,9 puan."],
    ["#deneyler/E12", "Ölçümlere ne kadar güvenebiliriz?", "Ana ölçümler beşer kez tekrarlandı. Yazma büyütmesi, sync ve SLOG etkileri anlamlı; disk düzenleri arasındaki hız farkları değil. Bu sınır gizlenmeden gösteriliyor."],
    ["#uretim", "Bulgulardan çalışan sunucuya", "Deneylerin önerdiği ayarlar kalıcı bir sunucuya dönüştü: RAIDZ2, sıcak yedek, saatlik snapshot, ikinci havuza replikasyon ve haftalık scrub."],
    ["#canli", "Canlı izleme", "Sunucu açıksa gerçek veriler akar ve disk sökme gösterisi yapılabilir. Kapalıysa kaydedilmiş gerçek bir oturum oynar."],
    ["#kavramlar", "Dersle bağlantı", "Dosya sistemi, çökme tutarlılığı, önbellek, RAID, sistem çağrıları ve güvenlik: ders konularının projedeki karşılığı bu tabloda."],
  ];
  let i = -1;
  const git = (n) => {
    i = Math.max(0, Math.min(DURAK.length - 1, n));
    const [hedef, b, a] = DURAK[i];
    location.hash = hedef;
    $("tur").replaceChildren(el("div", { "aria-live": "polite" }, el("div", { class: "no" }, `Durak ${i + 1} / ${DURAK.length}`), el("div", { class: "b" }, b), el("div", { class: "a" }, a)),
      el("div", { class: "dugmeler" }, dugme("Geri", () => git(i - 1), { simge: "geri", disabled: i === 0 ? "" : null }),
        i < DURAK.length - 1 ? dugme("İleri", () => git(i + 1), { sinif: "birincil" }) : dugme("Bitir", bitir, { sinif: "birincil" }),
        i < DURAK.length - 1 ? dugme("Turu kapat", bitir, { sinif: "sade" }) : null));
  };
  function basla() { document.body.classList.add("turda", "buyuk-yazi"); git(0); }
  function bitir() { document.body.classList.remove("turda", "buyuk-yazi"); i = -1; }
  const acik = () => i >= 0;
  $("tur-baslat").onclick = () => (acik() ? bitir() : basla());
  return { basla, bitir, acik, ileri: () => git(i + 1), geri: () => git(i - 1) };
})();
