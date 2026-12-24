# TrueNAS: ZFS ile Depolama Sunucusu

**Canlı sürüm:** https://emr4h00.github.io/truenas-zfs-depolama-sunucusu/

Bir dosya sistemi verimizi bozulmadan, saldırıdan, disk arızasından ve elektrik kesintisinden koruyabilir mi?
Bu soruyu yanıtlamak için dizüstü bilgisayarda gerçek bir TrueNAS SCALE sunucusu (Hyper-V, 10 sanal disk) kuruldu, dört felaket bilerek yaratıldı ve sonuç ölçüldü.
Bu depo, ölçümleri gösteren **ZFS Kontrol Merkezi** web arayüzünü içerir.

Emrah Dursun · Bitlis Eren Üniversitesi, Bilgisayar Mühendisliği · BMU1301 İşletim Sistemleri dönem projesi

## Öne çıkan bulgular

| Felaket | Sonuç |
|---|---|
| Sessiz veri bozulması | ext4 512 parçanın 289'unu hata vermeden yanlış teslim etti; ZFS hiç yanlış veri vermedi |
| Fidye yazılımı | Şifrelenen 3 000 dosyanın tamamı tek komutla 0,12 saniyede geri geldi |
| Disk arızası | RAIDZ2 iki disk eksikken bütün veriyi doğru okudu |
| Elektrik kesintisi | fsync ile onaylanan 2 574 kaydın hiçbiri kaybolmadı |

Diskler sanal ve tek bir SSD üzerinde olduğu için hız değerleri başka donanıma genellenemez.

## İçindekiler

- **Ana sayfa:** diskleri sökülüp takılabilen sunucu kasası ve temel sonuçlar
- **Deneyler:** 13 deney, 2 algoritma modeli ve 1 taban ölçümü; grafik, yorum, ham veri ve betikler
- **Simülatörler:** RAID-Z, copy-on-write, bozulma ve onarım, ARC ile LRU önbelleği
- **Sunucu:** kaydedilmiş gerçek bir canlı izleme oturumu ve üretim sunucusunun ayarları
- **Danışman:** ölçümlere dayalı ayar önerisi
- **Başvuru:** terim sözlüğü ve işletim sistemleri dersiyle bağlantılar

Bu sürümde sunucuya canlı bağlantı yoktur; canlı izleme sayfası kayıttan oynar.

## Yerelde açma

Depoyu indirip `index.html` dosyasını açın. Kurulum, internet ya da kütüphane gerekmez.
