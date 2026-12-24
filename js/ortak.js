// Ortak yardımcılar: DOM kısaltmaları, günlük, özet (hash), biçimlendirme
"use strict";
const $ = (id) => document.getElementById(id);
const el = (etiket, ozellik = {}, ...cocuk) => {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(ozellik)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "html") e.innerHTML = v;
    else if (k === "style" && typeof v === "object") Object.assign(e.style, v);
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of cocuk.flat()) if (c !== null && c !== undefined && c !== false) e.append(c instanceof Node ? c : document.createTextNode(c));
  return e;
};
const B20 = window.B20 || null;              // veri/veri.js (analysis/arayuz_verisi.py üretir)
const kacis = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sayi = (v, b) => ((typeof Grafik !== "undefined") ? Grafik.sayi(v, b) : String(v));

// index.html'deki <symbol id="i-…"> simgeleri
const ikonHtml = (ad) => `<svg class="ik" aria-hidden="true"><use href="#i-${ad}"/></svg>`;
const ikon = (ad) => el("span", { style: "display:contents", html: ikonHtml(ad) });
const dugme = (ad, tikla, { sinif = "", simge = "", ...oz } = {}) => el("button", { type: "button", class: sinif || null, onclick: tikla, ...oz }, simge ? ikon(simge) : null, ad);
const deneyEtiket = (kod) => el("a", { class: "etiket", href: "#deneyler/" + kod }, kod);
// Tema değişkeninin o anki değeri (canvas çizimleri CSS değişkeni okuyamaz)
const temaRengi = (ad) => getComputedStyle(document.documentElement).getPropertyValue(ad).trim();

// Sağ altta kısa bildirim. tur: bilgi | iyi | kotu
function bildir(metin, tur = "bilgi", sure = 6000) {
  const b = el("div", { class: "bildirim " + tur }, ikon(tur === "iyi" ? "tamam" : tur === "kotu" ? "uyari" : "bilgi"), el("div", {}, metin));
  $("bildirimler").append(b);
  setTimeout(() => b.remove(), sure);
}
async function kopyala(metin) {
  try { await navigator.clipboard.writeText(metin); }
  catch (h) {                                    // file:// altında pano API'si kapalı olabilir
    const t = el("textarea", { style: "position:fixed;opacity:0" }); t.value = metin; document.body.append(t); t.select(); document.execCommand("copy"); t.remove();
  }
  bildir("Panoya kopyalandı.", "iyi", 2500);
}
// Onay penceresi: true/false döndürür
function onayla(baslik, govde, evet, tehlikeli = false) {
  return new Promise((coz) => {
    const d = el("dialog", { "aria-label": baslik }, el("h2", {}, baslik), ...govde.map((g) => el("p", { html: g })));
    const bitir = (v) => { d.close(); d.remove(); coz(v); };
    d.append(el("div", { class: "dugmeler" }, dugme("Vazgeç", () => bitir(false), { autofocus: "" }), dugme(evet, () => bitir(true), { sinif: tehlikeli ? "tehlike" : "birincil" })));
    d.addEventListener("cancel", (e) => { e.preventDefault(); bitir(false); });
    document.body.append(d); d.showModal();
  });
}

// Günlük yazıcı (simülatör modülleri)
function gunluk(id, metin, tur = "") {
  const kutu = $(id);
  const t = new Date().toLocaleTimeString("tr-TR");
  kutu.prepend(el("div", { class: tur }, `${t}  ${metin}`));
  while (kutu.children.length > 120) kutu.lastChild.remove();
}

// FNV-1a 32 bit → 4 haneli onaltılık "sağlama toplamı" (gösterim amaçlı)
function ozet(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 4);
}

function istatistikYaz(id, satirlar) {
  $(id).innerHTML = satirlar.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("");
}

const yuzde = (x, b = 1) => "%" + sayi(100 * x, b);
const rastgele = (n) => Math.floor(Math.random() * n);
const DEMO = new URLSearchParams(location.search).has("demo");   // ekran görüntüsü için hazır sahne

// Bölümlü seçici: [[etiket, fonksiyon], ...] → ilkini çalıştırır, tıklanınca diğerine geçer
function secici(secenekler, kap, baslangic = 0) {
  const s = el("div", { class: "secici", role: "group" });
  secenekler.forEach(([ad, f], i) => {
    const b = el("button", { type: "button" }, ad);
    b.onclick = () => { s.querySelectorAll("button").forEach((x) => { x.classList.toggle("aktif", x === b); x.setAttribute("aria-pressed", x === b); }); f(kap); };
    b.setAttribute("aria-pressed", i === baslangic);
    if (i === baslangic) b.classList.add("aktif");
    s.append(b);
  });
  if (secenekler.length) secenekler[baslangic][1](kap);
  return s;
}

// Sıralanabilir veri tablosu: {basliklar, satirlar} (hücre: değer ya da {v, s})
function veriTablosu(t) {
  const kap = el("div", { class: "tablo-kap" });
  const tablo = el("table", { class: "veri" });
  kap.append(tablo);
  const hucre = (c) => (c && typeof c === "object" ? c : { v: c });
  const sayisal = (v) => {
    if (typeof v === "number") return v;
    const m = String(v).replace(/[%×x\s]/g, "").replace(/\./g, "").replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(m) ? parseFloat(m) : null;
  };
  let satirlar = t.satirlar.slice(), sira = { i: -1, yon: 1 };
  const ciz = () => {
    tablo.innerHTML = "";
    const thead = el("thead"), tr = el("tr");
    t.basliklar.forEach((b, i) => {
      const d = el("button", { type: "button", title: "Sırala" }, b, el("span", { class: "ok" }, sira.i === i ? (sira.yon > 0 ? "▲" : "▼") : ""));
      const th = el("th", { scope: "col", "aria-sort": sira.i === i ? (sira.yon > 0 ? "ascending" : "descending") : null }, d);
      d.onclick = () => {
        sira = { i, yon: sira.i === i ? -sira.yon : 1 };
        satirlar.sort((a, c) => {
          const x = hucre(a[i]).v, y = hucre(c[i]).v, nx = sayisal(x), ny = sayisal(y);
          return (nx !== null && ny !== null ? nx - ny : String(x).localeCompare(String(y), "tr")) * sira.yon;
        });
        ciz();
        tablo.querySelectorAll("th button")[i].focus();
      };
      tr.append(th);
    });
    thead.append(tr); tablo.append(thead);
    const tb = el("tbody");
    for (const r of satirlar) {
      const tr2 = el("tr");
      r.forEach((c) => {
        const h = hucre(c);
        tr2.append(el("td", { class: [h.s, sayisal(h.v) !== null ? "sayi" : ""].filter(Boolean).join(" ") }, h.v === null || h.v === undefined ? "—" : String(h.v)));
      });
      tb.append(tr2);
    }
    tablo.append(tb);
  };
  ciz();
  return kap;
}

// Basit sözdizimi renklendirme (bash / python / powershell) + satır numaraları
function kodGoster(metin, dil) {
  const anahtar = {
    sh: "if|then|else|elif|fi|for|in|do|done|while|case|esac|function|return|local|export|set|source|exit|trap|readonly",
    py: "def|class|return|if|elif|else|for|while|in|import|from|as|with|try|except|finally|raise|lambda|None|True|False|and|or|not|is|yield|global|nonlocal|pass|break|continue",
    ps1: "param|function|if|else|elseif|foreach|for|while|return|try|catch|finally|throw|switch|begin|process|end",
  }[dil] || "";
  const re = new RegExp(
    String.raw`(#[^\n]*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\$\{?[A-Za-z_][\w]*\}?)|\b(${anahtar || "\u0000"})\b|\b(\d+(?:\.\d+)?)\b`, "g");
  const satirlar = metin.replace(/\r/g, "").split("\n");
  if (satirlar.at(-1) === "") satirlar.pop();
  return satirlar.map((s) => {
    let cikti = "", son = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(s))) {
      if (m[0] === "") { re.lastIndex++; continue; }
      // '#' kabuk değişkeni içinde ($#) ya da URL'de değilse yorumdur
      if (m[1] && dil !== "py" && m.index > 0 && /[$\w{]/.test(s[m.index - 1])) { continue; }
      cikti += kacis(s.slice(son, m.index));
      const sinif = m[1] ? "t-yorum" : m[2] ? "t-dize" : m[3] ? "t-degisken" : m[4] ? "t-anahtar" : "t-sayi";
      cikti += `<span class="${sinif}">${kacis(m[0])}</span>`;
      son = m.index + m[0].length;
    }
    return `<span class="sat">${cikti + kacis(s.slice(son)) || " "}</span>`;
  }).join("");
}

// Ham metni dosya olarak indir (Blob)
function indir(ad, metin, tur = "text/plain") {
  const a = el("a", { href: URL.createObjectURL(new Blob([metin], { type: tur + ";charset=utf-8" })), download: ad });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

