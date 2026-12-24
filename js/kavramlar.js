// Kavramlar ve ders: terimlerin günlük dille açıklaması, İşletim Sistemleri konularıyla eşleşme
"use strict";
const KavramSayfa = (() => {
  // [terim, açılım/İngilizce, açıklama, ilgili sayfalar (deney kodu ya da simülatör)]
  const KAVRAM = [
    ["ARC", "Adaptive Replacement Cache", "ZFS'nin RAM'deki okuma önbelleği. Son kullanılanlar ile sık kullanılanları ayrı tutar ve aralarındaki payı kendisi ayarlar.", ["E04", "H1"]],
    ["Blok klonlama", "block cloning, reflink", "Dosya kopyalanırken veriyi çoğaltmak yerine aynı bloklara ikinci bir işaretçi koymak.", ["E10"]],
    ["Copy-on-write", "yazarken kopyala", "Değişen veriyi eskisinin üzerine değil boş bir yere yazmak. Eski hâl, yeni hâl tamamen yazılana kadar durur.", ["H2", "E11"]],
    ["Dedup", "deduplication, tekilleştirme", "Aynı içerikli blokları bir kez saklamak. Her bloğun özeti RAM'de tutulduğu için bellek ister.", ["E10"]],
    ["dRAID", "distributed RAID", "Yedek alanı bütün disklere dağıtan RAID-Z türü. Çok diskli havuzlarda yeniden yapılandırmayı hızlandırmak için tasarlanmıştır.", ["E01", "E08"]],
    ["fsync", "sistem çağrısı", "Programın \"bu veri diske ulaşmadan dönme\" isteği. Veritabanları her işlemden sonra kullanır.", ["E05", "E11"]],
    ["Havuz", "zpool", "Disklerin birleştirilmesiyle oluşan depolama alanı. Dosya sistemleri bu ortak alandan pay alır.", ["E01"]],
    ["L2ARC", "ikinci düzey ARC", "RAM'e sığmayan önbelleğin bir SSD'ye taşan kısmı. Ancak havuzdan daha hızlı bir aygıtta işe yarar.", ["E04"]],
    ["Parite", "parity", "Eksik veriyi geri hesaplamaya yarayan ek bilgi. RAID-Z1 bir, Z2 iki, Z3 üç disk kaybını karşılar.", ["E01"]],
    ["RAID-Z", "ZFS'nin parite düzeni", "Her kaydı kendi paritesiyle birlikte, değişken genişlikte yazar. Klasik RAID-5'teki yarım kalan yazma sorunu oluşmaz.", ["E01", "E08"]],
    ["recordsize", "kayıt boyutu", "ZFS'nin bir dosyayı böldüğü en büyük parça. İş yükünün yazma boyutuna uymazsa küçük bir değişiklik çok veri yazdırır.", ["E03"]],
    ["Replikasyon", "zfs send / receive", "Snapshot'ı başka bir havuza ya da sunucuya göndermek. Sonraki gönderimler yalnızca değişen blokları taşır.", ["E09"]],
    ["Resilver", "yeniden yapılandırma", "Değiştirilen diskin verisini diğer disklerden yeniden oluşturmak. ZFS yalnızca dolu blokları kopyalar.", ["E08"]],
    ["Rollback", "geri dönüş", "Dosya sistemini bir snapshot'ın anına döndürmek. Veri kopyalanmaz, kök işaretçisi değişir.", ["E06"]],
    ["Sağlama toplamı", "checksum", "Bloğun içeriğinden hesaplanan kısa özet. Okunan veri özetle uyuşmuyorsa blok bozulmuştur.", ["E07"]],
    ["Scrub", "tam denetim", "Havuzdaki bütün dolu blokları okuyup sağlama toplamlarını doğrulamak ve bozuk kopyaları onarmak.", ["E07"]],
    ["Sessiz bozulma", "bit rot", "Diskin hata bildirmeden yanlış veri döndürmesi.", ["E07"]],
    ["Snapshot", "anlık görüntü", "Dosya sisteminin belli bir andaki salt okunur hâli. Alındığında yer kaplamaz; veri değiştikçe eski blokları tutar.", ["E06"]],
    ["SLOG", "ayrı ZIL aygıtı", "ZIL'in havuzdan ayrı, hızlı bir diske konması. fsync bekleyen yazmaları hızlandırır.", ["E05"]],
    ["txg", "transaction group, işlem grubu", "Bellekte biriken yazmaların topluca diske inen paketi. Varsayılan olarak en geç 5 saniyede bir kapanır.", ["E13", "E11"]],
    ["Uberblock", "ağacın kökü", "Geçerli blok ağacını gösteren en üst kayıt. Tek hamlede güncellendiği için disk ya eski ya yeni hâldedir.", ["H2"]],
    ["vdev", "virtual device", "Havuzu oluşturan disk grubu; örneğin altı diskli bir RAIDZ2. Dayanıklılık bu grupta sağlanır.", ["E01"]],
    ["Yazma büyütmesi", "write amplification", "Diske gerçekte yazılan baytın, programın yazmak istediğine oranı.", ["E03", "E12"]],
    ["ZIL", "ZFS Intent Log", "fsync'li yazmaların önce kaydedildiği günlük. Kesintiden sonra buradan tamamlanır.", ["E05", "E11"]],
  ];
  function ciz(kap) {
    kap.append(el("div", { class: "baslik-blok" }, el("div", {}, el("h1", {}, "Kavramlar ve ders"), el("p", {}, "Arayüzde geçen terimlerin kısa açıklaması ve projenin İşletim Sistemleri dersiyle bağlantısı."))));
    if (B20) {
      const ders = el("div", { class: "metin genis", html: B20.metinler.DERS });
      // son sütundaki "E01, E03" gibi kodları bağlantıya çevir
      ders.querySelectorAll("tbody tr td:last-child").forEach((td) => { const k = td.textContent.split(",").map((x) => x.trim()); td.textContent = ""; td.append(el("span", { class: "etiket-sira" }, ...k.map(deneyEtiket))); });
      kap.append(el("section", {}, el("div", { class: "bolum-bas" }, el("h2", {}, "Ders konusu, projede nerede?"), el("p", {}, "İşletim Sistemleri konuları ve ilgili deneyler")), ders));
    }
    const liste = el("dl", { style: "margin:0" }), ara = el("input", { type: "search", placeholder: "Terim ara", "aria-label": "Terim ara" });
    const doldur = () => {
      const q = ara.value.trim().toLocaleLowerCase("tr-TR");
      const bul = KAVRAM.filter((k) => !q || (k[0] + " " + k[1] + " " + k[2]).toLocaleLowerCase("tr-TR").includes(q));
      liste.replaceChildren(...bul.map(([t, a, n, d]) => el("div", { class: "kavram", id: "kavram-" + t.replace(/\W+/g, "-") }, el("dt", {}, t, el("span", {}, a)), el("dd", {}, n), el("div", { class: "etiket-sira" }, ...d.map(deneyEtiket)))));
      if (!bul.length) liste.append(el("div", { class: "bos-durum" }, "Bu terim listede yok."));
    };
    ara.oninput = doldur; doldur();
    kap.append(el("section", { class: "bolum" }, el("div", { class: "bolum-bas", style: "align-items:center" }, el("h2", { style: "flex:1" }, "Terimler"), ara), liste));
  }
  return { ciz, KAVRAM };
})();
