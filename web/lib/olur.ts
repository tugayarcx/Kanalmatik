import "server-only";
import { z } from "zod";
import { cache } from "react";
import { adimlariOku } from "./adim";
import type { Adim } from "./adimTipleri";
import { ACIK_NOT, ekranVerisi } from "./ajans";
import type { BantKarti } from "./bantYolu";
import { dogrudanMi } from "./dogrudan";
import { DILLER, duzeltmeIstegi } from "./istek";
import type { oturum } from "./oturum";
import { bugunIstanbul, gunEkle } from "./pil";
import { alanlariOku, markaBul } from "./sohbet";
import type { GunSatiri, OlurVideo } from "./olurTipleri";

/** Ana ekran ve Videolar: üyenin kendi markalarının bandı. Ajansın onay kapısı ve Müdür'ün notu yalnız platform yöneticisine eklenir. */
type Oturum = Awaited<ReturnType<typeof oturum>>;

const gunAdi = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso + "T12:00:00Z").toLocaleDateString("tr-TR", { timeZone: "UTC", ...o });
export const yerel = (d = new Date()) => d.toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).replace(" ", "T").slice(0, 16);

/** İstanbul saatiyle "2026-12-29T18:00" → "yarın 18.00", "salı 18.00", "3 Ocak 18.00". Saat verilmezse yalnız gün. */
export function neZaman(t: string, bugun = bugunIstanbul()) {
  const g = t.slice(0, 10), s = t.length > 10 ? " " + t.slice(11, 16).replace(":", ".") : "";
  if (g === bugun) return "bugün" + s;
  if (g === gunEkle(bugun, 1)) return "yarın" + s;
  if (g === gunEkle(bugun, -1)) return "dün" + s;
  if (g > bugun && g <= gunEkle(bugun, 6)) return gunAdi(g, { weekday: "long" }).toLocaleLowerCase("tr") + s;
  return gunAdi(g, { day: "numeric", month: "long" }) + s;
}

/** Sayının iyelik eki: 1’i, 2’si, 3’ü, 6’sı, 10’u. */
export function iyelik(n: number) {
  const son = n % 10, on = Math.floor(n / 10) % 10;
  return `${n}’${son ? ["", "i", "si", "ü", "ü", "i", "sı", "si", "i", "u"][son] : ["ü", "u", "si", "u", "ı", "si", "ı", "i", "i", "ı"][on]}`;
}

type Grup = { t: string; id: string; ad: string; marka: string; diller: Set<string>; kapak: string | null; video: string | null; link: string | null; ileri: string | null; hata: boolean; plan: string[]; cikmayan: string[]; neden?: string };

/** Takvimdeki ve son bir haftada çıkan paylaşımlar. Aynı videonun hesapları ve dilleri tek karttır. */
function paylasimlar({ d, u, alan }: Awaited<ReturnType<typeof alanlariOku>>[number], simdi: string, bugun: string): OlurVideo[] {
  const hesap = new Map(d.hesaplar.map((h) => [h.id, h])), grup = new Map<string, Grup>();
  for (const p of d.paylasimlar) {
    const h = hesap.get(p.hesap);
    if (!h) continue;
    const m = markaBul(h.kanal), t = `${p.yerel_gun}T${(p.yerel_saat ?? "").slice(0, 5)}`.replace(/T$/, "");
    const v = m && u?.videolar.find((x) => x.marka === m && ["ig", "yt"].some((pl) => x.hesap[`${m}-${h.dil}-${pl}`]?.g === p.yerel_gun));
    const id = `${alan.id}|${v ? v.id : `${h.kanal}|${p.baslik ?? t}`}`;
    const g = grup.get(id) ?? { t, id, ad: v ? v.ad.split(": ")[0] : p.baslik || "Adsız video", marka: h.kanal, diller: new Set<string>(), kapak: v?.kapak ?? null, video: v?.video ?? null, link: null, ileri: null, hata: false, plan: [], cikmayan: [] };
    g.diller.add(DILLER[h.dil as keyof typeof DILLER] ?? h.dil);
    g.video ??= p.video ?? null;
    if (p.durum === "scheduled" && p.id && p.kaynak_id?.startsWith("plan:")) g.plan.push(p.id);
    if (p.durum === "failed") { g.hata = true; if (p.kaynak_id?.startsWith("plan:")) { if (p.hata && !g.neden?.includes(p.hata)) g.neden = [g.neden, p.hata].filter(Boolean).join(" "); if (p.id) g.cikmayan.push(p.id); } }
    else if (p.durum === "published") { g.link ??= p.url; if (t > g.t) g.t = t; }
    else if (t >= simdi && (!g.ileri || t < g.ileri)) g.ileri = t;
    grup.set(id, g);
  }
  return [...grup.values()].map((g) => ({ id: g.id, ad: g.ad, marka: g.marka, dil: [...g.diller].join(", "), kapak: g.kapak, video: g.video, link: g.link,
      neden: g.neden, plan: g.plan.length + g.cikmayan.length && alan.rol !== "uye" ? { alan: alan.id, bekleyen: g.plan, cikmayan: g.cikmayan } : undefined,
      yer: neZaman(g.ileri ?? g.t, bugun), zaman: g.ileri ?? g.t, durum: g.ileri ? "sirada" : g.link || !g.hata ? "yayinda" : "sorun" }));
}
const once = (a: OlurVideo, b: OlurVideo) => (a.zaman ?? "").localeCompare(b.zaman ?? "");

const metin = z.string().catch("");
const kapiSema = z.looseObject({ id: z.string(), ad: z.string(), m: metin, dil: metin, gun: z.string().optional().catch(undefined), surum: z.string(), kapakAdresi: z.string().nullish() });
const ajansSema = z.object({
  markalar: z.array(z.looseObject({ id: z.string(), ad: z.string() })).catch([]),
  onay: z.array(kapiSema).catch([]),
  mudur: z.looseObject({ metin: z.string(), zaman: z.string().nullish() }).nullable().catch(null),
});

/** Ajansın kaydı. Aynı istekte Bugün ekranı da okur, veritabanına bir kez gidilir. */
export const ajansOku = cache(() => ekranVerisi(true, null).catch((e) => (console.error("ajans verisi okunamadı", e), null)));

/** Ajansın onay kapısındaki videolar ve Müdür'ün sözü. Yalnız platform yöneticisi için çağrılır. */
async function ajansKapisi(bugun: string) {
  const v = await ajansOku();
  const s = ajansSema.parse({ markalar: v?.icerik?.MARKALAR, onay: v?.kayit?.onay, mudur: v?.mudur });
  const ad = new Map(s.markalar.map((m) => [m.id, m.ad]));
  const acik = (tur: string) => new Set((v?.notlar ?? []).filter((n) => n.tur === tur && ACIK_NOT.includes(n.durum)).map((n) => `${n.video}|${n.surum}`));
  const verilen = acik("onay"), duzeltmede = acik("duzelt");
  const kararlar = [...(v?.notlar ?? [])].filter((n) => n.tur !== "not" && n.video).sort((a, b) => b.zaman.localeCompare(a.zaman));
  /** Bu sürüm için istenen ya da bu sürümün karşıladığı düzeltme. */
  const istenen = (x: { id: string; surum: string }) => {
    const n = duzeltmede.has(`${x.id}|${x.surum}`) ? kararlar.find((k) => k.tur === "duzelt" && k.video === x.id && k.surum === x.surum) : kararlar.find((k) => k.video === x.id);
    return n?.tur === "duzelt" && (n.surum !== x.surum || duzeltmede.has(`${x.id}|${x.surum}`)) ? n.metin.replace(/^“[^”]*” için düzeltme:\s*/, "") : undefined;
  };
  const durum = (k: string) => duzeltmede.has(k) ? "duzeltmede" : verilen.has(k) ? "verildi" : "bekliyor";
  const videolar = s.onay.map((x): OlurVideo => ({ id: x.id, ad: x.ad, marka: ad.get(x.m) ?? "", dil: x.dil, kapak: x.kapakAdresi ?? null, video: null, link: null,
    yer: x.gun ? neZaman(x.gun, bugun) : x.dil, durum: durum(`${x.id}|${x.surum}`), istenen: istenen(x), karar: { tur: "ajans", surum: x.surum, m: x.m } }));
  return { videolar, mudur: s.mudur && { metin: s.mudur.metin, zaman: s.mudur.zaman ? neZaman(yerel(new Date(s.mudur.zaman)), bugun) : "" } };
}

export async function olurVerisi(o: Oturum) {
  const yonetici = !!o.profil?.yonetici, bugun = bugunIstanbul(), simdi = yerel();
  const saat = (t: string) => neZaman(yerel(new Date(t)), bugun);
  const [alanlar, ajans, kayitlar] = await Promise.all([alanlariOku(o), yonetici ? ajansKapisi(bugun) : null,
    Promise.all(o.alanlar.map((a) => adimlariOku(o.db, a.id, yonetici || a.rol !== "uye", saat)))]);
  const adimlar = new Map(kayitlar.flatMap((m) => [...m]));

  const durak = { fikir: 0, senaryo: 0, ses: 0, kurgu: 0, olur: 0, yayin: 0 };
  const istekler: OlurVideo[] = [], bant: BantKarti[] = [];
  const banda = (asama: number, id: string, ad: string, not: string, kapak: string | null = null, yapilan: Adim[] | undefined = adimlar.get(id)) => bant.push({ id: `${id}|${asama}`, ad, asama, not, kapak, adimlar: yapilan });
  for (const { alan, isler, u, d } of alanlar) {
    const dogrudan = alan.rol === "uye" ? [] : d.hesaplar.filter((h) => dogrudanMi(h.kaynak_id.split(":")[0])).map((h) => ({ id: h.id, platform: h.platform, ad: h.kullanici_adi ?? h.kanal }));
    for (const i of isler) {
      // Hazır videonun düzeltmesi: onay beklerken ve yeniden yapılırken video ekranda kalır.
      const istendi = duzeltmeIstegi(i), duzeltmede = !!i.onizleme && !!i.duzeltme && ["bekliyor", "onaylandi", "yapiliyor", "hazir"].includes(i.durum);
      if (duzeltmede) { durak.kurgu++; banda(4, i.id, i.baslik, istendi ? "Düzeltme istendi, onay bekliyor." : "Düzeltmesi yapılıyor."); }
      else if (i.durum === "bekliyor") { durak.fikir++; banda(1, i.id, i.baslik, "Onay bekliyor. Onaylanınca senaryosu yazılır."); }
      else if (i.durum === "onaylandi") { durak.senaryo++; banda(2, i.id, i.baslik, "Sırada, senaryosu yazılacak."); }
      else if (i.durum === "yapiliyor") { durak.kurgu++; banda(4, i.id, i.baslik, "Ses ve görüntü hazırlanıyor."); }
      if (!i.onizleme || (i.durum !== "hazir" && !duzeltmede)) continue;
      const film = /\.mp4(\?|$)/.test(i.onizleme);
      istekler.push({ id: i.id, adimlar: adimlar.get(i.id), ad: i.baslik, marka: alan.ad, dil: i.diller.map((x) => DILLER[x as keyof typeof DILLER] ?? x).join(", "), kapak: null, video: film ? i.onizleme : null, link: film ? null : i.onizleme,
        yer: istendi ? "düzeltme onay bekliyor" : i.istenen_gun ? neZaman(i.istenen_gun, bugun) : "gün seçilmedi", durum: i.duzeltme ? "duzeltmede" : i.yayin_onayi ? "verildi" : "bekliyor", istenen: (yonetici || (alan.rol !== "uye" && i.durum !== "hazir")) && i.duzeltme || undefined, karar: yonetici ? { tur: "is" } : alan.rol !== "uye" ? { tur: "uye" } : undefined,
        planla: dogrudan.length && film && i.yayin_onayi && !i.duzeltme ? { alan: alan.id, gun: i.istenen_gun && i.istenen_gun > bugun ? i.istenen_gun : gunEkle(bugun, 1), hesaplar: dogrudan } : undefined });
    }
    for (const v of u?.videolar ?? []) {
      const ad = v.ad.split(": ")[0];
      if (v.asama === 2) { durak.fikir++; banda(1, v.id, ad, "Fikir seçildi."); }
      else if (v.asama === 3) { durak.senaryo++; banda(2, v.id, ad, "Senaryosu yazılıyor."); }
      else if (v.asama >= 4 && v.asama <= 6) { durak.kurgu++; banda(4, v.id, ad, "Ses ve görüntü hazırlanıyor."); }
    }
  }
  const kapida = [...istekler, ...(ajans?.videolar ?? [])], takvim = alanlar.flatMap((a) => paylasimlar(a, simdi, bugun));
  const sira = (d: OlurVideo["durum"]) => [...kapida, ...takvim].filter((v) => v.durum === d);
  const bekleyen = sira("bekliyor"), verilen = sira("verildi"), duzeltmede = sira("duzeltmede"), sirada = sira("sirada").sort(once);
  durak.kurgu += (ajans?.videolar ?? []).filter((x) => x.durum === "duzeltmede").length; durak.olur = bekleyen.length; durak.yayin = verilen.length + sirada.length;

  for (const x of bekleyen) banda(5, x.id, x.ad, "Hazır, olur bekliyor.", x.kapak);
  for (const x of [...sirada, ...verilen]) banda(6, x.id, x.ad, x.durum === "sirada" ? `Takvimde: ${x.yer}.` : "Olur verildi, yayın gününü bekliyor.", x.kapak);
  // Bantta her durakta bir video durur, olur kapısının önünde üç.
  const say: Record<number, number> = {}, kartlar = bant.sort((a, b) => a.asama - b.asama).filter((k) => (say[k.asama] = (say[k.asama] ?? 0) + 1) <= (k.asama === 5 ? 3 : 1));

  const kanal = new Map<string, GunSatiri>();
  for (const { d, alan } of alanlar) for (const h of d.hesaplar) {
    const k = `${alan.id}|${h.kanal}`, e = kanal.get(k);
    kanal.set(k, { id: k, ad: h.kanal, gun: Math.min(e?.gun ?? Infinity, h.hazir) });
  }
  return {
    yonetici, kartlar, tarih: gunAdi(bugun, { day: "numeric", month: "long", weekday: "long" }), durak, toplam: Object.values(durak).reduce((a, b) => a + b, 0),
    bekleyen, duzeltmede, videolar: [...bekleyen, ...verilen, ...sirada, ...duzeltmede, ...sira("sorun"), ...sira("yayinda").sort((a, b) => once(b, a))],
    siradaki: sirada[0] ? `Sıradaki yayın ${sirada[0].yer}, ${sirada[0].marka}.` : "Takvimde bekleyen yayın yok.",
    gunler: [...kanal.values()], mudur: ajans?.mudur ?? null, hesapVar: kanal.size > 0, tazeleniyor: alanlar.some((a) => a.tazeleniyor),
  };
}
export type OlurVerisi = Awaited<ReturnType<typeof olurVerisi>>;
