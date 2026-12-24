// Uygulama kabuğu: yönlendirme (#sayfa/alt), menü, tema, arama, klavye kısayolları ve belgeler sayfası
"use strict";
(() => {
  const SAYFA_AD = {
    genel: "Ana sayfa", deneyler: "Deneyler", danisman: "Yapılandırma danışmanı", raidz: "Havuz ve RAID-Z", cow: "Copy-on-write",
    onarim: "Bozulma ve onarım", arc: "Önbellek: ARC ve LRU", uretim: "Üretim sunucusu", canli: "Canlı izleme", kavramlar: "Kavramlar ve ders", belgeler: "Kod ve kurulum",
  };
  const VERISIZ = ["raidz", "cow", "onarim", "arc", "belgeler", "kavramlar"];   // veri.js olmadan da çalışan sayfalar
  // üst menü: [ad, sayfalar]; birden çok sayfası olan bölümün sayfaları içerikte alt sekme olarak görünür
  const MENU = [["Ana sayfa", ["genel"]], ["Deneyler", ["deneyler"]], ["Simülatörler", ["raidz", "cow", "onarim", "arc"]], ["Sunucu", ["canli", "uretim"]], ["Danışman", ["danisman"]], ["Başvuru", ["kavramlar", "belgeler"]]];
  const SIMGE = { raidz: "raid", cow: "cow", onarim: "kalkan", arc: "onbellek", canli: "nabiz", uretim: "sunucu", kavramlar: "kitap", belgeler: "belge" };
  $("kenar").append(...MENU.map(([ad, ss]) => el("div", { class: "grup" },
    el("a", { class: "git", href: "#" + ss[0], "data-s": ss.join(" ") }, ad, ss[0] === "canli" ? el("i", { class: "canli-nokta", id: "canli-nokta" }) : null),
    ss.length > 1 ? el("div", { class: "altlar" }, ...ss.map((x) => el("a", { href: "#" + x, "data-s": x }, SAYFA_AD[x]))) : null)));
  const cizilen = new Set();
  const CIZICI = {
    genel: () => GenelSayfa.ciz($("s-genel")), danisman: () => DanismanSayfa.ciz($("s-danisman")), uretim: () => UretimSayfa.ciz($("s-uretim")),
    canli: () => CanliSayfa.ciz($("s-canli")), kavramlar: () => KavramSayfa.ciz($("s-kavramlar")), belgeler: () => belgelerCiz($("s-belgeler")),
  };
  const deneyBul = (kod) => B20 && B20.deneyler.find((d) => d.kod === kod);

  if (B20) {
    const k = B20.kapak;
    $("kenar-ayak").innerHTML = `<b>${kacis(k.ogrenci)}</b><span>${kacis(k.ders)}</span><span>B20 · TrueNAS: ZFS ile Depolama Sunucusu</span>`;
    $("veri-yok").remove();
  } else {
    $("veri-yok").querySelector(".vy-durum").textContent = "Arayüz kodu yüklendi ama veri dosyası (veri/veri.js) bulunamadı.";
  }

  // ------------------------------------------------------------ yönlendirme
  let onceki = null;
  function git() {
    const [ad0, alt, altSekme] = location.hash.slice(1).split("/"), ad = SAYFA_AD[ad0] ? ad0 : "genel";
    document.querySelectorAll(".sekme").forEach((x) => x.classList.toggle("aktif", x.id === "s-" + ad));
    document.querySelectorAll(".kenar a").forEach((a) => (a.dataset.s.split(" ").includes(ad) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    const bolum = MENU.find((m) => m[1].includes(ad))[1];
    $("alt-sekmeler").replaceChildren(...(bolum.length > 1 ? bolum.map((x) => el("a", { href: "#" + x, "aria-current": x === ad ? "page" : null }, ikon(SIMGE[x]), SAYFA_AD[x])) : []));
    const d = ad === "deneyler" ? deneyBul(alt) : null;
    document.title = (d ? `${d.kod} ${d.baslik}` : SAYFA_AD[ad]) + " · ZFS Kontrol Merkezi";
    try {
      if (!B20 && !VERISIZ.includes(ad)) { /* uyarı kutusu görünür kalır */ }
      else if (ad === "deneyler") DeneySayfa.ciz($("s-deneyler"), alt, altSekme);
      else if (CIZICI[ad] && !cizilen.has(ad)) { cizilen.add(ad); CIZICI[ad](); }
    } catch (h) { console.error(h); $("s-" + ad).append(el("div", { class: "kart bos-durum" }, "Bu sayfa çizilemedi: " + h.message)); }
    window.dispatchEvent(new CustomEvent("sekme", { detail: ad }));
    menu(false);
    if (onceki !== null) { window.scrollTo({ top: 0 }); if (!Tur.acik()) $("sayfa").focus({ preventScroll: true }); }
    onceki = ad;
  }
  window.addEventListener("hashchange", git);

  // ------------------------------------------------------------ menü (dar ekran) ve tema
  function menu(ac) {
    if (document.body.classList.contains("menu-acik") === ac) return;
    document.body.classList.toggle("menu-acik", ac);
    $("menu-ac").setAttribute("aria-expanded", ac);
    if (ac) document.querySelector(".kenar a.git[aria-current]")?.focus(); else $("menu-ac").focus({ preventScroll: true });
  }
  $("menu-ac").onclick = () => menu(!document.body.classList.contains("menu-acik"));
  $("menu-perde").onclick = () => menu(false);
  document.querySelector(".kenar").addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
  $("atla").onclick = (e) => { e.preventDefault(); $("sayfa").focus(); };       // adres çubuğundaki sayfayı değiştirmeden

  const temaSimge = () => {
    const acik = document.documentElement.dataset.tema === "acik";
    $("tema-dugme").innerHTML = ikonHtml(acik ? "ay" : "gunes");
    $("tema-dugme").setAttribute("aria-label", acik ? "Koyu temaya geç" : "Açık temaya geç"); $("tema-dugme").title = $("tema-dugme").getAttribute("aria-label");
  };
  $("tema-dugme").onclick = () => {
    const yeni = document.documentElement.dataset.tema === "acik" ? "koyu" : "acik";
    document.documentElement.dataset.tema = yeni;
    try { localStorage.setItem("b20-tema3", yeni); } catch (h) { /* gizli pencerede saklanmaz */ }
    temaSimge(); window.dispatchEvent(new Event("tema"));
  };
  temaSimge();

  // ------------------------------------------------------------ arama (Ctrl K)
  const kucuk = (s) => s.toLocaleLowerCase("tr-TR"), duz = (h) => (h || "").replace(/<[^>]+>/g, " ");
  const OGE = Object.entries(SAYFA_AD).map(([ad, b]) => ({ kod: "", ad: b, ek: "Sayfa", hedef: "#" + ad, ara: kucuk(b), govde: "" }));
  if (B20) for (const d of B20.deneyler) OGE.push({ kod: d.kod, ad: d.baslik, ek: "Deney", hedef: "#deneyler/" + d.kod, ara: kucuk(`${d.kod} ${d.baslik}`), govde: kucuk([d.soru, d.yontem, d.metrik, duz(d.yorum), GenelSayfa.OZ[d.kod]].join(" ")) });
  for (const [t, a, n] of KavramSayfa.KAVRAM) OGE.push({ kod: "", ad: t, ek: "Kavram", hedef: "#kavramlar", kavram: t, ara: kucuk(t + " " + a), govde: kucuk(n) });
  const arka = $("palet-arka"), girdi = $("palet-girdi"), sonuc = $("palet-sonuc");
  let secili = 0, bulunan = [], odakGeri = null;
  function ara() {
    const q = kucuk(girdi.value.trim());
    bulunan = OGE.map((o) => [o, !q ? (o.ek === "Kavram" ? 0 : 1) : o.ara.startsWith(q) ? 4 : o.ara.includes(q) ? 3 : o.govde.includes(q) ? 1 : 0]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).map((x) => x[0]).slice(0, q ? 12 : 30);
    secili = 0;
    sonuc.replaceChildren(...bulunan.map((o, i) => el("a", { href: o.hedef, onclick: (e) => { e.preventDefault(); sec(o); }, onmousemove: () => { secili = i; isaretle(); } }, o.kod ? el("b", {}, o.kod) : null, o.ad, el("span", {}, q && !o.ara.includes(q) ? o.ek + ", metinde geçiyor" : o.ek))));
    if (!bulunan.length) sonuc.append(el("div", { class: "bos-durum" }, "Sonuç yok. Daha kısa bir sözcük deneyin."));
    isaretle();
  }
  const isaretle = () => { [...sonuc.children].forEach((c, i) => c.classList.toggle("secili", i === secili)); sonuc.children[secili]?.scrollIntoView?.({ block: "nearest" }); };
  function sec(o) {
    kapat(); location.hash = o.hedef;
    if (o.kavram) setTimeout(() => document.getElementById("kavram-" + o.kavram.replace(/\W+/g, "-"))?.scrollIntoView({ block: "center" }), 60);
  }
  function ac() { odakGeri = document.activeElement; arka.classList.add("acik"); girdi.value = ""; ara(); girdi.focus(); }
  function kapat() { if (!arka.classList.contains("acik")) return; arka.classList.remove("acik"); odakGeri?.focus?.({ preventScroll: true }); }
  $("arama-ac").onclick = ac;
  arka.onclick = (e) => { if (e.target === arka) kapat(); };
  girdi.oninput = ara;
  arka.onkeydown = (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { secili = Math.max(0, Math.min(bulunan.length - 1, secili + (e.key === "ArrowDown" ? 1 : -1))); isaretle(); e.preventDefault(); }
    else if (e.key === "Enter" && bulunan[secili]) { e.preventDefault(); sec(bulunan[secili]); }
    else if (e.key === "Escape") { e.stopPropagation(); kapat(); }
    else if (e.key === "Tab") e.preventDefault();                               // odak arama kutusunda kalır; seçim oklarla
  };

  // ------------------------------------------------------------ klavye
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); arka.classList.contains("acik") ? kapat() : ac(); return; }
    if (arka.classList.contains("acik") || document.querySelector("dialog[open]") || e.ctrlKey || e.altKey || e.metaKey) return;
    const odak = document.activeElement, yaziyor = /INPUT|TEXTAREA|SELECT/.test(odak?.tagName || ""), sekmede = odak?.getAttribute?.("role") === "tab";
    if (e.key === "Escape") { if (document.body.classList.contains("menu-acik")) menu(false); else if (Tur.acik()) Tur.bitir(); else document.body.classList.remove("buyuk-yazi"); return; }
    if (Tur.acik() && (e.key === "PageDown" || e.key === "PageUp")) { e.preventDefault(); e.key === "PageDown" ? Tur.ileri() : Tur.geri(); return; }
    if (yaziyor || sekmede) return;
    const yon = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (yon && Tur.acik()) yon > 0 ? Tur.ileri() : Tur.geri();
    else if (yon && location.hash.startsWith("#deneyler/")) DeneySayfa.komsu(yon);
    else if (e.key.toLowerCase() === "f") document.body.classList.toggle("buyuk-yazi");
  });

  // ------------------------------------------------------------ belgeler sayfası
  function belgelerCiz(kap) {
    const dizin = [
      ["lab/hyperv/", "Sanal makineyi kurar, disk söküp takar, elektriği keser (PowerShell)"],
      ["lab/zfs/", "TrueNAS'ta çalışan deney betikleri, E00–E13 (bash ve Python)"],
      ["lab/api/", "TrueNAS API istemcisi, üretim havuzu, canlı panel sunucusu"],
      ["lab/orkestra.py", "Bütün deneyleri Windows'tan sırayla çalıştırır"],
      ["analysis/", "Grafikler, H1 ve H2 modelleri, arayüzün veri paketi"],
      ["results/raw/", "Ham ölçümler (JSON Lines) ve konsol günlükleri"],
      ["arayuz/", "Bu arayüz; internet ve kurulum gerektirmez"],
      ["tests/", "Algoritma, istatistik ve proje bütünlüğü testleri"],
    ];
    const komut = "# 1) Sanal makine ve deney diskleri (yönetici PowerShell)\npowershell -File lab\\hyperv\\01_vm_olustur.ps1 -Baslat\n# 2) Kurulum (parolayı siz girersiniz)\npy lab\\orkestra.py kurulum\n# 3) Bütün deneyler, elektrik kesintisi ve üretim havuzu\npy lab\\orkestra.py hepsi\n# 4) Şekiller ve arayüz verisi\npy analysis\\grafikler.py\npy analysis\\arayuz_verisi.py\n# 5) Canlı izleme: http://127.0.0.1:8020\npy lab\\api\\canli_panel.py";
    kap.append(
      el("div", { class: "baslik-blok" }, el("div", {}, el("h1", {}, "Kod ve kurulum"), el("p", {}, "Projenin klasörleri ve deneyleri baştan çalıştırmak için gereken komutlar."))),
      el("section", {}, el("div", { class: "bolum-bas" }, el("h2", {}, "Projede ne nerede?")), veriTablosu({ basliklar: ["Klasör", "İçerik"], satirlar: dizin })),
      el("section", { class: "bolum" }, el("div", { class: "bolum-bas", style: "align-items:center" }, el("h2", { style: "flex:1" }, "Baştan üretme"), dugme("Komutları kopyala", () => kopyala(komut), { simge: "kopya" })),
        el("p", { class: "kucuk", style: "margin-bottom:10px" }, "Windows 11 Pro, Hyper-V ve Python 3.12 gerekir."), el("div", { class: "kod-kap" }, el("pre", { html: kodGoster(komut, "ps1") }))),
      el("section", { class: "bolum" }, el("div", { class: "bolum-bas" }, el("h2", {}, "Klavye kısayolları")),
        el("table", { class: "istatistik", style: "max-width:560px" }, el("tbody", {}, ...[["Ctrl K", "Arama"], ["Sol ve sağ ok", "Önceki ya da sonraki deney (turda durak)"], ["Page Up, Page Down", "Turda gezinme (kumanda)"], ["F", "Büyük yazılı görünüm"], ["Esc", "Açık pencereyi ya da turu kapatma"]].map(([a, b]) => el("tr", {}, el("td", {}, el("kbd", {}, a)), el("td", {}, b)))))));
  }

  git();
})();
