// İçerik Akışı: veri.json (ajan her çalıştığında yeniler) + db'de yalnız kullanıcının konu seçimleri (secim/konular).
const MEDYA = "https://tugayarcx.github.io/kanalmatik-medya/"; // veri.json, kapak/ ve video/ bu depoda
const ADIMLAR = [
  { id: "hesaplar", ad: "Hesaplar", soru: "Hangi hesapta kaç gün hazır?" },
  { id: "surec", ad: "Süreç", soru: "Hangi video hangi aşamada?" },
  { id: "konular", ad: "Konular", soru: "Sırada hangi hikâyeler var?" },
  { id: "takvim", ad: "Takvim", soru: "Hangi gün ne çıkıyor?" },
];
const AYAR_VARSAYILAN = {
  hedef_gun: 7, kredi_sinir: 50, bakiye_uyari: 150, tur_sabah: "09:43", tur_aksam: "21:43", aksam_turu: true,
  bildirim: "tikaninca", pazar_ozeti: true,
  saat_tarih_tr: "20:00", saat_tarih_en: "03:00", saat_tarih_es: "03:00",
  saat_harita_tr: "13:00", saat_harita_en: "03:00", saat_harita_es: "05:00",
};
const ASAMA = ["", "Fikir", "Sırada", "Senaryo ve ses", "Görsel", "Kurgu", "Dil sürümleri", "Planlandı", "Yayında"];
const ASAMA_ACIK = ["", "Havuzda bekleyen konular.", "Üretim sırası gelmiş, ajan başlayacak.", "Metin yazılıyor, anlatım kaydediliyor.", "Küre ve sahneler hazırlanıyor.", "Video birleştiriliyor, kontrol ediliyor.", "İngilizce ve İspanyolca sürümler yapılıyor.", "Relay'de günü ve saati belli.", "En az bir hesapta yayına çıktı."];
const MARKA = { tarih: "Masalsı Tarih", harita: "Masalsı Harita" };
const MARKA_ACIK = { tarih: "kinetik videolar", harita: "sadece küre videoları" };
const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const GUNLER = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const DURUM_AD = { published: "yayında", scheduled: "planlı", publishing: "yükleniyor", failed: "hata", dis: "Relay dışında planlı" };

const S = { adim: "hesaplar", marka: "tarih", veri: null, secim: { one: [], atla: [], ozel: [] }, kapali: [], ayar: { ...AYAR_VARSAYILAN }, ayarDurum: "", revize: {}, rvTaslak: {}, kayit: "", taslak: "", hucre: null, db: null, dbHazir: false };
const $ = (s) => document.querySelector(s);
function h(etiket, oz = {}, ...cocuk) {
  const e = etiket === "svg" || oz.ns ? document.createElementNS("http://www.w3.org/2000/svg", etiket) : document.createElement(etiket);
  for (const [k, v] of Object.entries(oz)) {
    if (k === "ns" || v == null || v === false) continue;
    if (k === "class") e.setAttribute("class", v);
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of cocuk.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
const gunYaz = (iso, uzun) => { if (!iso) return "yok"; const d = new Date(iso + "T12:00:00"); return `${d.getDate()} ${AYLAR[d.getMonth()]}${uzun ? " " + GUNLER[d.getDay()] : ""}`; };
const sayiKisa = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace(".0", "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(".0", "") + "B" : String(n);
const guvenliLink = (u) => (typeof u === "string" && u.startsWith("https://") ? u : null);

/* ---------- 1. Fenerler ---------- */
function pil(gun, hedef) { // yatay pil: 7 hücre; 3 ve altında kırmızı-turuncu uyarı ışığı yanar
  const tam = gun >= hedef, kritik = gun <= 3, renk = tam ? "var(--iyi)" : kritik ? "var(--kotu)" : "var(--uyari)";
  const s = h("svg", { viewBox: "0 0 150 40", role: "img", "aria-label": `${gun} gün hazır, hedef ${hedef}` });
  s.append(h("rect", { ns: 1, x: 1.5, y: 4.5, width: 122, height: 31, rx: 8, fill: "var(--deniz)", stroke: "var(--cizgi)", "stroke-width": 2 }),
    h("rect", { ns: 1, x: 125, y: 13, width: 6, height: 14, rx: 2.5, fill: "var(--cizgi)" }));
  const adim = 113.4 / hedef;
  for (let i = 0; i < hedef; i++) s.append(h("rect", { ns: 1, x: 7 + i * adim, y: 10, width: adim - 2.8, height: 20, rx: 3.5, fill: i < Math.min(gun, hedef) ? renk : "transparent", stroke: i < Math.min(gun, hedef) ? "none" : "var(--cizgi)", "stroke-width": 1 }));
  if (kritik) s.append(h("circle", { ns: 1, cx: 142, cy: 20, r: 7, fill: "var(--kotu)", opacity: .25, class: "lamba" }), h("circle", { ns: 1, cx: 142, cy: 20, r: 4, fill: "var(--kotu)", class: "lamba" }));
  return s;
}
function pilGenis(gun, hedef) { // geniş ekrandaki ince pil (masaustu.css)
  return h("div", { class: "pil-genis", "aria-hidden": "true" }, Array.from({ length: hedef }, (_, i) => h("i", { class: i < gun ? "dolu" : "" })));
}
function fenerler() {
  const d = S.veri.durum, hedef = d.hedef;
  const tam = d.hesaplar.filter((x) => x.hazir >= hedef).length, enAz = Math.min(...d.hesaplar.map((x) => x.hazir));
  const bugun = S.veri.takvim?.bugun, ogeler = S.veri.icerik?.ogeler || [];
  let yayinda = 0, planli = 0;
  for (const o of ogeler) for (const m of ["tarih", "harita"]) for (const x of Object.values(o[m]?.hesap || {})) { if (x.d === "published" && x.g === bugun) yayinda++; if (x.d === "scheduled") planli++; }
  const hucre = (a, b2, ad, vurgu) => h("div", { class: "sayac" + (vurgu ? " " + vurgu : "") }, h("b", {}, a, b2 ? h("small", {}, b2) : null), h("span", {}, ad));
  const kutu = [h("section", { class: "hk" },
    h("div", { class: "hk-ust" },
      h("div", { class: "halka", style: `--p:${Math.round((tam / d.hesaplar.length) * 100)}` }, h("b", {}, `${tam}`, h("small", {}, `/${d.hesaplar.length}`))),
      h("div", { class: "hk-yazi" }, h("strong", {}, tam === d.hesaplar.length ? "Hepsi hedefte" : `${tam} hesap hedefte`), h("span", {}, `Hedef: her hesapta ${hedef} gün`))),
    h("div", { class: "sayaclar" }, hucre(String(enAz), " gün", "en düşük pil", enAz <= 3 ? "kotu" : ""), hucre(String(yayinda), "", "bugün yayında"), hucre(String(planli), "", "planlı paylaşım")))];
  const t = d.tikanmalar || [];
  kutu.push(t.length ? h("section", { class: "bekleyen" }, h("h3", {}, "Senden beklenen"), h("ul", {}, t.map((x) => h("li", {}, h("strong", {}, x.baslik), h("p", {}, x.detay + " " + x.yap)))))
    : h("section", { class: "bekleyen bos" }, "Senden beklenen bir şey yok. Ajan kendi başına ilerliyor."));
  const sira = S.hsira || "sayfa", filt = S.hfiltre || "hepsi";
  const cip = (deger, ad, anahtar) => h("button", { type: "button", "aria-pressed": String((anahtar === "s" ? sira : filt) === deger), onclick: () => { if (anahtar === "s") S.hsira = deger; else S.hfiltre = deger; ciz(); } }, ad);
  kutu.push(h("div", { class: "hfiltre" },
    h("div", { class: "secici", role: "group", "aria-label": "Diziliş" }, cip("sayfa", "Sayfaya göre", "s"), cip("eksik", "Eksik önce", "s")),
    h("div", { class: "secici", role: "group", "aria-label": "Filtre" }, cip("hepsi", "Hepsi", "f"), cip("tarih", "Tarih", "f"), cip("harita", "Harita", "f"), cip("ig", "Instagram", "f"), cip("yt", "YouTube", "f"))));
  const uyar = (x) => filt === "hepsi" || x.a.startsWith(filt) || x.a.endsWith("-" + filt);
  const kare = (x, markaGoster) => {
    const [m, dil, pl] = x.a.split("-"), sinif = x.hazir >= hedef ? "iyi" : x.hazir <= 3 ? "kotu" : "uyari";
    return h("div", { class: "fener " + sinif, title: x.bagli || "bağlı değil" },
      h("div", { class: "pp-kap" }, h("img", { class: "pp", src: `pp/${m}-${dil}.jpg`, alt: "", width: 44, height: 44 }), h("i", { class: "rozet-pl " + pl }, pl === "ig" ? "IG" : "YT")),
      h("div", { class: "kim" }, `${dil.toUpperCase()} ${pl === "ig" ? "Instagram" : "YouTube"}`),
      markaGoster ? h("div", { class: "marka-et" }, MARKA[m]) : null,
      h("div", { class: "kanal-ad" }, x.ad.replace(/ (TR|EN|ES) (IG|YT)$/, "")),
      pil(x.hazir, hedef), pilGenis(x.hazir, hedef),
      h("div", { class: "son" + (x.hazir <= 3 ? " az" : "") }, h("span", {}, x.hazir, h("small", {}, " gün")), h("span", { class: "tarih" }, x.son ? "son " + gunYaz(x.son) : "plan yok")),
      x.enCok ? h("a", { class: "encok", href: guvenliLink(x.enCok.u) || "#", target: "_blank", rel: "noopener", title: "En çok izlenen" }, "▶ ", x.enCok.ad, h("b", {}, " " + sayiKisa(x.enCok.n))) : h("div", { class: "encok bos" }, "izlenme: veri yok"),
      x.hata.length ? h("div", { class: "hata-et" }, x.hata.length + " hata") : null);
  };
  if (sira === "eksik") {
    const hs = d.hesaplar.filter(uyar).slice().sort((p, q) => p.hazir - q.hazir);
    kutu.push(h("section", { class: "filo" }, h("div", { class: "fenerler" }, hs.map((x) => kare(x, true)))));
  } else for (const m of ["tarih", "harita"]) {
    const DS = { tr: 0, en: 1, es: 2 }, hs = d.hesaplar.filter((x) => x.a.startsWith(m) && uyar(x)).sort((p, q) => { const [, dp, pp] = p.a.split("-"), [, dq, pq] = q.a.split("-"); return (pp === pq ? 0 : pp === "ig" ? -1 : 1) || DS[dp] - DS[dq]; });
    if (!hs.length) continue;
    kutu.push(h("section", { class: "filo" }, h("div", { class: "filo-bas" }, h("h3", {}, MARKA[m]), h("span", {}, MARKA_ACIK[m])),
      h("div", { class: "fenerler" }, hs.map((x) => kare(x, false)))));
  }
  return kutu;
}

/* ---------- 2. Rota ---------- */
function markaSecici() {
  return h("div", { class: "secici", role: "group", "aria-label": "Sayfa" }, Object.keys(MARKA).map((m) =>
    h("button", { type: "button", "aria-pressed": String(S.marka === m), onclick: () => { S.marka = m; ciz(); } }, MARKA[m])));
}
function ilkGun(o) { const g = Object.values(o.hesap || {}).map((x) => x.g).sort(); return g[0]; }
function rota() {
  const m = S.marka, og = S.veri.icerik.ogeler.map((o) => ({ kod: o.kod, ad: o.ad, yil: o.yil, ...o[m] }));
  if (m === "tarih") for (const k of siraliKonular()) og.push({ kod: "konu-" + k.id, ad: k.ad, yil: k.yer, asama: k._sira ? 2 : 1, hesap: {}, not: k.kanca });
  const kutu = [h("div", { class: "giris" }, h("h2", {}, "Her video sekiz aşamadan geçer"),
    h("p", {}, "Fikirden yayına, yukarıdan aşağı ilerler. Bir videoya dokun: önizlemesini izle, hangi hesapta hangi gün çıktığını gör, revize notu bırak.")), h("div", { class: "satir-ust" }, markaSecici(), h("button", { type: "button", class: "dg", onclick: () => { const dolu = []; for (let a = 1; a <= 8; a++) if (og.some((o) => (o.asama || 1) === a)) dolu.push(a); S.kapali = S.kapali.length >= dolu.length ? [] : dolu; ciz(true); } }, "Hepsini aç / kapat"))];
  const yol = h("div", { class: "rota" });
  for (let a = 1; a <= 8; a++) {
    const b = og.filter((o) => (o.asama || 1) === a).sort((x, y) => (ilkGun(x) || "9").localeCompare(ilkGun(y) || "9"));
    const kapali = b.length > 0 && S.kapali.includes(a);
    const bas = b.length
      ? h("button", { type: "button", class: "liman-bas acilir", "aria-expanded": String(!kapali), onclick: () => { S.kapali = S.kapali.includes(a) ? S.kapali.filter((x) => x !== a) : [...S.kapali, a]; ciz(true); } },
          h("span", { class: "no" }, a + "/8"), h("h3", {}, ASAMA[a]), h("span", { class: "say" }, b.length + " video"), h("span", { class: "ok" }, "▾"))
      : h("div", { class: "liman-bas" }, h("span", { class: "no" }, a + "/8"), h("h3", {}, ASAMA[a]), h("span", { class: "say" }, "boş"));
    const l = h("section", { class: `liman ${b.length ? "dolu" : "bos"} ${a === 8 ? "son" : ""} ${kapali ? "kapali" : ""}` }, bas);
    if (b.length && !kapali) l.append(h("p", { class: "acik" }, ASAMA_ACIK[a]), h("div", { class: "gemiler" }, b.map((o) => gemi(o, m))));
    yol.append(l);
  }
  kutu.push(yol);
  return kutu;
}
function gemi(o, m) {
  const g = ilkGun(o);
  return h("button", { type: "button", class: "gemi", onclick: () => kartAc(o, m) },
    h("span", { class: "kap" }, bekleyenRv(o, m) ? h("span", { class: "rv-isaret" }, "revize") : null, o.kapak ? h("img", { src: MEDYA + o.kapak, alt: "", loading: "lazy" }) : h("span", { class: "yok" }, h("b", {}, ((o.yil || "").match(/\d{4}/) || [""])[0]), h("i", {}, "kapak yok"))),
    h("span", { class: "isim" }, o.ad), h("span", { class: "gunu" }, g ? gunYaz(g) : ASAMA[o.asama || 1]));
}
function kartAc(o, m) {
  const dlg = $("#kart"), a = o.asama || 1;
  const hesaplar = S.veri.durum.hesaplar.filter((x) => x.a.startsWith(m));
  dlg.replaceChildren(h("div", { class: "kart-ic" },
    h("div", { class: "kart-ust" }, o.kapak ? h("img", { src: MEDYA + o.kapak, alt: "" }) : h("div", { class: "bosk" }),
      h("div", { class: "yazi" }, h("span", { class: "yil" }, `${MARKA[m]} · ${o.yil || ""}`), h("h2", {}, o.ad), h("span", { class: "rozet planli", style: "align-self:flex-start" }, `${a}/8 ${ASAMA[a]}`)),
      h("button", { type: "button", class: "kapat", "aria-label": "Kapat", onclick: () => dlg.close() }, "×")),
    h("div", { class: "iz", role: "img", "aria-label": `Aşama ${a}/8: ${ASAMA[a]}` }, ASAMA.slice(1).map((ad, i) => h("div", { class: i + 1 < a ? "gecti" : i + 1 === a ? "simdi" : "" }, ad))),
    o.not ? h("p", { class: "not" }, o.not) : null,
    o.video ? h("video", { class: "onizle", src: MEDYA + o.video, controls: true, playsinline: true, preload: "none", poster: o.kapak ? MEDYA + o.kapak : null }) : null,
    revizeKutu(o, m),
    h("ul", { class: "hesap-liste" }, hesaplar.map((x) => {
      const k = (o.hesap || {})[x.a], link = k && guvenliLink(k.u);
      const r = !k ? ["yok", "henüz yok"] : k.d === "published" ? ["yayinda", "yayında"] : k.d === "failed" ? ["hata", "hata"] : ["planli", "planlı"];
      return h("li", {}, h("span", { class: "h" }, x.ad.replace(MARKA[m] + " ", "")), h("span", { class: "t" }, k ? `${gunYaz(k.g)} ${k.s}` : ""), h("span", { class: "rozet " + r[0] }, r[1]),
        link ? h("a", { href: link, target: "_blank", rel: "noopener" }, "aç") : null);
    }))));
  dlg.showModal();
}

/* ---------- revize ---------- */
const rvId = (o, m) => `${m}-${o.kod}`;
function revizeKutu(o, m) {
  if (o.kod.startsWith("konu-")) return null;
  const id = rvId(o, m), notlar = (S.revize[id] || []);
  const durum = h("p", { class: "kayit", role: "status", id: "rv-durum" }, "");
  const alan = h("textarea", { id: "rv-metin", rows: 3, maxlength: 600, placeholder: "Örnek: Kanca cümlesi daha sert olsun. 12. saniyedeki yazı küçük kalmış.", "aria-label": "Revize notu" });
  alan.value = S.rvTaslak[id] || ""; alan.addEventListener("input", () => { S.rvTaslak[id] = alan.value; });
  const yayinda = (o.asama || 1) >= 8;
  return h("section", { class: "revize" }, h("h3", {}, "Revize iste"),
    h("p", { class: "not" }, yayinda ? "Bu video yayında. Notun, henüz çıkmamış hesaplardaki sürümlere ve sonraki işlere uygulanır." : "Notunu yaz, takvim aynı kalır. Ajan videoyu düzeltir ve aynı güne, aynı saate yeniden koyar. Yetişmezse sana haber verir."),
    notlar.length ? h("ul", { class: "rv-liste" }, notlar.map((n) => h("li", { class: n.durum === "yapildi" ? "ok" : "" }, h("span", { class: "rozet " + (n.durum === "yapildi" ? "yayinda" : "planli") }, n.durum === "yapildi" ? "yapıldı" : "bekliyor"), h("span", {}, n.metin), n.cevap ? h("em", {}, "Ajan: " + n.cevap) : null))) : null,
    h("form", { onsubmit: (e) => { e.preventDefault(); revizeGonder(o, m, alan, durum); } }, alan, h("button", { type: "submit", class: "ana" }, "Revizeyi gönder")), durum);
}
async function revizeGonder(o, m, alan, durum) {
  const metin = alan.value.trim(), id = rvId(o, m);
  if (!metin) { durum.textContent = "Önce notunu yaz."; return; }
  if (!S.db) { durum.textContent = "Kaydedilemedi: bu görünümde kayıt kapalı. Notunu sohbetten yazabilirsin."; durum.className = "kayit hata"; return; }
  durum.textContent = "Gönderiliyor…"; durum.className = "kayit";
  try {
    const ref = S.db.doc("revize/" + id), snap = await ref.get();
    const eski = snap.exists ? [...(snap.data().notlar || [])] : [];
    const notlar = [...eski, { metin: metin.slice(0, 600), zaman: new Date().toISOString(), durum: "bekliyor" }];
    await ref.set({ kod: o.kod, marka: m, ad: o.ad, notlar });
    S.revize[id] = notlar; S.rvTaslak[id] = ""; kartAc(o, m);
    const d2 = document.getElementById("rv-durum"); if (d2) { d2.textContent = "Gönderildi. Ajan bir sonraki turunda (09:43 ya da 21:43) uygular."; d2.className = "kayit tamam"; }
    if (S.adim === "surec") ciz();
  } catch { durum.textContent = "Gönderilemedi. Bağlantını kontrol edip yeniden dene."; durum.className = "kayit hata"; }
}
const bekleyenRv = (o, m) => (S.revize[rvId(o, m)] || []).some((n) => n.durum !== "yapildi");

/* ---------- 3. Konular ---------- */
function siraliKonular() {
  const hv = S.veri.konular.havuz, s = S.secim;
  const one = s.one.map((id) => hv.find((k) => k.id === id)).filter(Boolean).map((k, i) => ({ ...k, _sira: i + 1 }));
  return [...one, ...hv.filter((k) => !s.one.includes(k.id) && !s.atla.includes(k.id)), ...hv.filter((k) => s.atla.includes(k.id)).map((k) => ({ ...k, _atla: true }))];
}
function konular() {
  const hv = siraliKonular(), aktif = hv.filter((k) => !k._atla), bakiye = S.veri.durum.bakiye, kr = aktif[0]?.kredi || 45;
  const kutu = [h("div", { class: "giris" }, h("h2", {}, "Sıradaki hikâyeleri sen diz"),
    h("p", {}, "Ajan Masalsı Tarih için bu havuzdan sırayla, sormadan video üretir. ", h("b", {}, "Öne al"), " dediklerin önce yapılır, ", h("b", {}, "Atla"), " dediklerin yapılmaz. Seçimlerin kaydedilir, ajan her sabah 09:43'te okur.")),
    h("div", { class: "hk" },
      h("div", {}, h("b", {}, aktif.length), h("span", {}, "havuzda konu")),
      h("div", {}, h("b", {}, "~" + kr), h("span", {}, "kredi / video (tahmin)")),
      h("div", {}, h("b", {}, bakiye ?? "?"), h("span", {}, "kredi bakiye")),
      h("div", {}, h("b", {}, bakiye ? "~" + Math.floor(bakiye / kr) : "?"), h("span", {}, "videoya yeter (tahmin)"))),
    h("div", { class: "biletler" }, hv.map((k) => h("article", { class: `bilet ${k._sira ? "one" : ""} ${k._atla ? "atla" : ""}` },
      k._sira ? h("span", { class: "sira" }, k._sira + ". sırada") : null,
      h("span", { class: "yer" }, k.yer), h("h3", {}, k.ad), h("p", { class: "kanca" }, k.kanca),
      h("div", { class: "dugme" },
        h("button", { type: "button", class: "dg", "aria-pressed": String(!!k._sira), onclick: () => sec("one", k.id) }, k._sira ? "Öne alındı" : "Öne al"),
        h("button", { type: "button", class: "dg ikinci", "aria-pressed": String(!!k._atla), onclick: () => sec("atla", k.id) }, k._atla ? "Atlanıyor" : "Atla"),
        h("span", { class: "kr" }, `~${k.kredi} kredi`))))),
    h("section", { class: "kendi" }, h("h3", {}, "Aklında başka bir hikâye var mı?"),
      h("form", { onsubmit: (e) => { e.preventDefault(); const v = $("#kendi-konu").value.trim(); if (!v) return; S.secim.ozel = [...S.secim.ozel, v.slice(0, 200)]; S.taslak = ""; kaydet(); ciz(); } },
        h("input", { id: "kendi-konu", type: "text", maxlength: 200, placeholder: "Örnek: Dans vebası, Strazburg 1518", "aria-label": "Kendi konun", value: S.taslak, oninput: (e) => { S.taslak = e.target.value; } }),
        h("button", { type: "submit", class: "ana" }, "Havuza ekle")),
      S.secim.ozel.length ? h("ul", {}, S.secim.ozel.map((t, i) => h("li", {}, h("span", {}, t), h("button", { type: "button", onclick: () => { S.secim.ozel = S.secim.ozel.filter((_, j) => j !== i); kaydet(); ciz(); } }, "kaldır")))) : null,
      h("p", { class: "kayit", style: "color:var(--soluk)" }, "Kendi yazdığın konuyu ajan önce iki kaynakla doğrular, sonra sıraya alır.")),
    h("p", { class: "kayit " + (S.kayit === "Kaydedildi." ? "tamam" : S.kayit.startsWith("Kaydedilemedi") ? "hata" : ""), id: "kayit-durum", role: "status" }, S.kayit || (S.dbHazir ? "" : "Kayıtlı seçimlerin yükleniyor…"))];
  return kutu;
}
function sec(tur, id) {
  const s = S.secim, diger = tur === "one" ? "atla" : "one";
  s[diger] = s[diger].filter((x) => x !== id);
  s[tur] = s[tur].includes(id) ? s[tur].filter((x) => x !== id) : [...s[tur], id];
  kaydet(); ciz();
}
let kayitSira = Promise.resolve();
function kaydet() {
  try { localStorage.setItem("sefer-secim", JSON.stringify(S.secim)); } catch {}
  if (!S.db) { S.kayit = S.dbHazir ? "Kaydedilemedi: bu görünümde kayıt kapalı. Seçimini sohbetten yazabilirsin." : "Bağlantı bekleniyor, birazdan kaydedilecek."; return; }
  if (!S.dbOkundu) { S.kayit = "Kayıtlı seçimlerin gelmeden kaydedemiyorum, birazdan yeniden dene."; return; }
  S.kayit = "Kaydediliyor…";
  const veri = { one: [...S.secim.one], atla: [...S.secim.atla], ozel: [...S.secim.ozel], zaman: new Date().toISOString() };
  kayitSira = kayitSira.then(() => S.db.doc("secim/konular").set(veri)).then(() => { S.kayit = "Kaydedildi."; }, () => { S.kayit = "Kaydedilemedi. Bağlantını kontrol edip yeniden dene."; }).then(() => { if (S.adim === "konular") { const e = $("#kayit-durum"); if (e) { e.textContent = S.kayit; e.className = "kayit " + (S.kayit === "Kaydedildi." ? "tamam" : "hata"); } } });
}
async function dbBagla() {
  try { const yerel = JSON.parse(localStorage.getItem("sefer-secim") || "null"); if (yerel) S.secim = { one: yerel.one || [], atla: yerel.atla || [], ozel: yerel.ozel || [] }; } catch {}
  const zaman = setTimeout(() => { if (!S.dbHazir) { S.dbHazir = true; if (S.adim === "konular") ciz(); } }, 10000);
  try {
    S.db = (await window.claude?.use?.("db")) || null;
    if (S.db) {
      const snap = await S.db.doc("secim/konular").get();
      if (snap.exists) { const d = snap.data(); S.secim = { one: [...(d.one || [])], atla: [...(d.atla || [])], ozel: [...(d.ozel || [])] }; S.dbOkundu = true; }
      else if (!snap.metadata?.fromCache) S.dbOkundu = true;
    }
  } catch { S.db = null; }
  try { if (S.db) { const as = await S.db.doc("ayar/genel").get(); if (as.exists && !S.ayarKirli) { const { zaman, ...v } = as.data(); S.ayar = { ...AYAR_VARSAYILAN, ...v }; } } } catch {}
  try { if (S.db) { const rs = await S.db.collection("revize").get(); for (const d of rs.docs) S.revize[d.id] = [...(d.data().notlar || [])]; } } catch {}
  clearTimeout(zaman); S.dbHazir = true; S.kayit = "";
  if (S.veri && ["konular", "surec", "ayarlar"].includes(S.adim)) ciz();
}

/* ---------- 4. Takvim ---------- */
function takvim() {
  const t = S.veri.takvim, hs = S.veri.durum.hesaplar;
  const kutu = [h("div", { class: "giris" }, h("h2", {}, "On dört günlük takvim"), h("p", {}, "Her satır bir hesap, her sütun bir gün. Bir noktaya dokun, o gün ne çıktığını gör. Saatler İstanbul saatidir.")),
    h("div", { class: "lejant" }, [["published", "yayında"], ["scheduled", "planlı"], ["dis", "Relay dışında planlı"], ["failed", "hata"], ["bos", "boş gün"]].map(([c, a]) => h("span", {}, h("span", { class: "hc " + c }, h("i")), a)))];
  const govde = h("tbody");
  hs.forEach((x, i) => {
    const tr = h("tr", { class: i === 6 ? "ayrac" : "" }, h("th", { scope: "row" }, x.ad));
    for (const g of t.gunler) {
      const k = (t.satirlar[x.a] || {})[g] || [], ilk = k.find((y) => y.d === "failed") || k[0];
      const sinif = ilk ? ilk.d : g < t.bugun ? "gecmis" : "bos", anahtar = x.a + "|" + g;
      tr.append(h("td", { class: g === t.bugun ? "bugun" : "" }, h("button", { type: "button", class: "hc " + sinif, "aria-pressed": String(S.hucre === anahtar), "aria-label": `${x.ad}, ${gunYaz(g)}: ${ilk ? DURUM_AD[ilk.d] || ilk.d : "plan yok"}`, onclick: () => { S.hucre = anahtar; ciz(true); } }, h("i"))));
    }
    govde.append(tr);
  });
  kutu.push(h("div", { class: "tk-sar" }, h("table", { class: "tk" }, h("thead", {}, h("tr", {}, h("th", {}, ""), t.gunler.map((g) => { const d = new Date(g + "T12:00:00"); return h("th", { scope: "col", class: g === t.bugun ? "bugun" : "" }, h("b", {}, d.getDate()), g === t.bugun ? "bugün" : GUNLER[d.getDay()]); }))), govde)));
  const sg = h("div", { class: "secili-gun", role: "status" });
  if (S.hucre) {
    const [a, g] = S.hucre.split("|"), x = hs.find((y) => y.a === a), k = (t.satirlar[a] || {})[g] || [];
    if (!k.length) sg.append(`${gunYaz(g, true)} · ${x.ad}: plan yok.`);
    for (const y of k) { const link = guvenliLink(y.u); sg.append(h("div", {}, `${gunYaz(g, true)} ${y.s} · ${x.ad} · ${y.b} · ${DURUM_AD[y.d] || y.d} `, link ? h("a", { href: link, target: "_blank", rel: "noopener" }, "aç") : null)); }
  } else sg.append(h("span", { style: "color:var(--soluk)" }, "Bir noktaya dokun."));
  kutu.push(sg);
  return kutu;
}

/* ---------- çerçeve ---------- */
/* ---------- 5. Ayarlar ---------- */
function ayarlar() {
  const a = S.ayar, f = (id, etiket, alan, ipucu) => h("label", { class: "ay-satir", for: id }, h("span", { class: "ay-ad" }, etiket, ipucu ? h("small", {}, ipucu) : null), alan);
  const sayi = (id, min, max, adim) => { const e = h("input", { id, type: "number", min, max, step: adim || 1, inputmode: "numeric" }); e.value = a[id]; e.addEventListener("input", () => { S.ayar[id] = Number(e.value); S.ayarKirli = true; }); return e; };
  const saat = (id) => { const e = h("input", { id, type: "time", step: 60 }); e.value = a[id]; e.addEventListener("input", () => { S.ayar[id] = e.value; S.ayarKirli = true; }); return e; };
  const anahtar = (id) => { const e = h("input", { id, type: "checkbox", class: "ay-anahtar" }); e.checked = !!a[id]; e.addEventListener("change", () => { S.ayar[id] = e.checked; S.ayarKirli = true; }); return e; };
  const bil = h("select", { id: "bildirim" }, [["tikaninca", "Sadece tıkanınca"], ["gunluk", "Her tur kısa özet"], ["sessiz", "Hiç yazma, sadece arayüz"]].map(([v, t]) => h("option", { value: v }, t)));
  bil.value = a.bildirim; bil.addEventListener("change", () => { S.ayar.bildirim = bil.value; S.ayarKirli = true; });
  const kart = (baslik, ...satir) => h("section", { class: "ay-kart" }, h("h3", {}, baslik), ...satir);
  return [h("div", { class: "giris" }, h("h2", {}, "Ajan nasıl çalışsın?"), h("p", {}, "Değiştirip kaydet. Ajan bir sonraki turunda okur ve uygular. Saat değişikliği o günden sonraki yeni planlara işler, planlanmış paylaşımlar yerinde kalır.")),
    kart("Stok ve kredi",
      f("hedef_gun", "Hesap başına hazır gün", sayi("hedef_gun", 3, 14), "Pil bu kadar hücreden oluşur"),
      f("kredi_sinir", "Video başına en çok kredi", sayi("kredi_sinir", 0, 200, 5), "Aşacaksa ajan sorar"),
      f("bakiye_uyari", "Bakiye uyarı eşiği", sayi("bakiye_uyari", 0, 2000, 10), "Bunun altına inince haber verir")),
    kart("Ajan turları (İstanbul)",
      f("tur_sabah", "Sabah turu", saat("tur_sabah")),
      f("aksam_turu", "Akşam turu açık", anahtar("aksam_turu"), "Revizeler ve hatalar için hafif tur"),
      f("tur_aksam", "Akşam turu", saat("tur_aksam"))),
    kart("Bildirim",
      f("bildirim", "Ne zaman yazsın", bil),
      f("pazar_ozeti", "Pazar haftalık özet", anahtar("pazar_ozeti"))),
    kart("Masalsı Tarih paylaşım saatleri", f("saat_tarih_tr", "Türkçe", saat("saat_tarih_tr")), f("saat_tarih_en", "İngilizce", saat("saat_tarih_en")), f("saat_tarih_es", "İspanyolca", saat("saat_tarih_es"))),
    kart("Masalsı Harita paylaşım saatleri", f("saat_harita_tr", "Türkçe", saat("saat_harita_tr")), f("saat_harita_en", "İngilizce", saat("saat_harita_en")), f("saat_harita_es", "İspanyolca", saat("saat_harita_es"))),
    h("div", { class: "ay-kaydet" }, h("button", { type: "button", class: "ana", onclick: ayarKaydet }, "Ayarları kaydet"),
      h("button", { type: "button", class: "dg", onclick: () => { S.ayar = { ...AYAR_VARSAYILAN }; ciz(); } }, "Varsayılana dön"),
      h("p", { class: "kayit", role: "status", id: "ay-durum" }, S.ayarDurum || ""))];
}
async function ayarKaydet() {
  const d = document.getElementById("ay-durum"), yaz = (t, c) => { S.ayarDurum = t; if (d) { d.textContent = t; d.className = "kayit " + (c || ""); } };
  const a = S.ayar;
  if (!(a.hedef_gun >= 3 && a.hedef_gun <= 14)) return yaz("Hazır gün 3 ile 14 arasında olmalı.", "hata");
  if (!(a.kredi_sinir >= 0)) return yaz("Kredi sınırı boş olamaz.", "hata");
  if (!S.db) return yaz("Kaydedilemedi: bu görünümde kayıt kapalı. Ayarı sohbetten yazabilirsin.", "hata");
  yaz("Kaydediliyor…");
  try { await S.db.doc("ayar/genel").set({ ...a, zaman: new Date().toISOString() }); S.ayarKirli = false; yaz("Kaydedildi. Ajan bir sonraki turda uygular.", "tamam"); }
  catch { yaz("Kaydedilemedi. Bağlantını kontrol edip yeniden dene.", "hata"); }
}

const SAHNE = { hesaplar: fenerler, surec: rota, konular, takvim };
const IKON = { // sabit, güvenli SVG'ler
  hesaplar: '<rect x="3" y="8" width="16" height="9" rx="2.5"/><path d="M21 11v3"/><path d="M6 11v3M9.5 11v3M13 11v3"/>',
  surec: '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><path d="M6 8v8"/><path d="M11 6h9M11 18h9M11 12h9"/>',
  konular: '<path d="M12 3l2.2 5.6L20 10l-4.4 3.7L17 20l-5-3.1L7 20l1.4-6.3L4 10l5.8-1.4z"/>',
  takvim: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  ayarlar: '<path d="M5 7h14M5 12h14M5 17h14"/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="8" cy="17" r="2" fill="currentColor"/>',
};
function ikon(id) { const s = h("span", { class: "ik", "aria-hidden": "true" }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${IKON[id] || ""}</svg>`; return s; }
function ciz(yerinde) {
  const i = ADIMLAR.findIndex((a) => a.id === S.adim), uyari = (S.veri?.durum.tikanmalar || []).length > 0;
  $("#duraklar").replaceChildren(...ADIMLAR.map((a, j) => h("button", { type: "button", class: "durak", "aria-current": String(j === i), title: a.soru, onclick: () => git(a.id) },
    ikon(a.id), h("span", { class: "gizli" }, a.ad), j === 0 && uyari ? h("span", { class: "nokta", title: "Senden beklenen var" }) : null)));
  if (!S.veri) { $("#sahne").replaceChildren(h("p", { class: "giris" }, S.hata || "Yükleniyor…")); return; }
  const sarmal = $(".tk-sar"), kay = sarmal ? sarmal.scrollLeft : 0;
  $("#sahne").replaceChildren(...SAHNE[S.adim]());
  if (yerinde && $(".tk-sar")) $(".tk-sar").scrollLeft = kay;
  const z = new Date(S.veri.durum.zaman);
  $("#guncel").textContent = `Güncellendi ${z.getDate()} ${AYLAR[z.getMonth()]} ${String(z.getHours()).padStart(2, "0")}:${String(z.getMinutes()).padStart(2, "0")}`;
  const once = ADIMLAR[i - 1], sonra = ADIMLAR[i + 1];
  $("#alt").replaceChildren(once ? h("button", { type: "button", onclick: () => git(once.id) }, "← " + once.ad) : h("span"), ...(sonra ? [h("button", { type: "button", class: "ileri", onclick: () => git(sonra.id) }, `Sonraki: ${sonra.ad} →`)] : []));
}
function git(id) { if (location.hash !== "#" + id) location.hash = id; else { S.adim = id; ciz(); } }
function hashOku() { const id = location.hash.slice(1); S.adim = ADIMLAR.some((a) => a.id === id) ? id : "hesaplar"; S.hucre = null; ciz(); window.scrollTo(0, 0); }
addEventListener("hashchange", hashOku);

async function basla(onceki) {
  if (onceki && onceki.marka in MARKA) S.marka = onceki.marka;
  if (onceki && Array.isArray(onceki.kapali)) S.kapali = onceki.kapali.filter((x) => Number.isInteger(x));
  if (onceki && typeof onceki.taslak === "string") S.taslak = onceki.taslak;
  if (onceki && onceki.rv && typeof onceki.rv === "object") S.rvTaslak = { ...onceki.rv };
  if (onceki && onceki.ayar && typeof onceki.ayar === "object") { S.ayar = { ...AYAR_VARSAYILAN, ...onceki.ayar }; S.ayarKirli = true; }
  window.claude?.hot?.snapshot?.(() => ({ kapali: S.kapali, marka: S.marka, taslak: S.taslak, rv: S.rvTaslak, ...(S.ayarKirli ? { ayar: S.ayar } : {}) }));
  hashOku();
  try { const r = await fetch(MEDYA + "veri.json", { cache: "no-store" }); if (!r.ok) throw 0; S.veri = await r.json(); }
  catch { S.hata = "Veri dosyası okunamadı. Sayfayı yenile; düzelmezse sohbetten haber ver."; }
  ciz(); dbBagla();
}
if (window.claude?.hot?.ready) window.claude.hot.ready((d) => basla(d || {})); else basla(window.claude?.hot?.data ?? {});
