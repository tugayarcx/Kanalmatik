import "server-only";
import { z } from "zod";
import { ACIK_NOT } from "./ajans";
import { ajansOku, neZaman, yerel } from "./olur";
import { bugunIstanbul, gunEkle } from "./pil";

/** Bugün ekranı, haftalık takvim ve izlenme sayfası: ajansın tek kaydından okunur. Koda marka bilgisi yazılmaz, hepsi kayıttan gelir. */
const yazi = z.string().catch(""), sayi = z.number().catch(0);
const sema = z.object({
  markalar: z.array(z.looseObject({ id: z.string(), ad: z.string(), renk: yazi, bos: z.boolean().optional().catch(undefined) })).catch([]),
  kayit: z.looseObject({
    zaman: z.string().nullable().catch(null),
    son: z.record(z.string(), z.string()).catch({}),
    hedef: z.record(z.string(), z.number()).catch({}),
    bos: z.array(z.object({ m: z.string(), t: z.string(), ne: yazi })).catch([]),
    yayin: z.array(z.object({ m: z.string(), t: z.string(), ad: z.string(), dil: yazi })).catch([]),
    onay: z.array(z.looseObject({ id: z.string(), ad: z.string(), m: yazi, dil: yazi, surum: z.string(), gun: z.string().optional().catch(undefined) })).catch([]),
    kredi: z.looseObject({ ses: z.number(), goruntu: z.number(), sesZaman: z.string().nullish(), goruntuZaman: z.string().nullish(), sesToplam: z.number().nullish(), yenilenme: z.string().nullish() }).nullable().catch(null),
    izlenme: z.looseObject({
      zaman: z.string().nullish(),
      hesaplar: z.array(z.looseObject({ m: z.string(), yer: yazi, dil: yazi, hesap: yazi, n: sayi, once: z.number().nullish().catch(null), video: sayi, takipci: sayi, en: z.looseObject({ n: sayi, ad: yazi }).nullish().catch(null) })).catch([]),
    }).nullable().catch(null),
  }).nullable().catch(null),
});

const DIL_KISA: Record<string, string> = { Türkçe: "TR", İngilizce: "EN", İspanyolca: "ES" };
/** "İngilizce" → "EN", "@marka.online" → ".online"; bilinmeyen olduğu gibi kalır. */
const kisaDil = (d: string) => DIL_KISA[d] ?? (d.startsWith("@") && d.includes(".") ? d.slice(d.indexOf(".")) : d);
/** "2026-12-31T05:00" → "05", "…T12:30" → "12.30". */
const kisaSaat = (t: string) => { const s = t.slice(11, 16); return s.endsWith(":00") ? s.slice(0, 2) : s.replace(":", "."); };
const saat = (t: string) => t.slice(11, 16).replace(":", ".");
const gunFarki = (a: string, b: string) => Math.round((Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 864e5);
const YER: Record<string, string> = { ig: "Instagram", yt: "YouTube" };
export const yerAdi = (y: string) => YER[y] ?? y;
export const bin = (n: number) => n.toLocaleString("tr-TR");

export type Uyari = { tur: "kotu" | "bilgi"; baslik: string; aciklama: string; yol: string; bag: string };
export type Kutu = { ad: string; etiket: string; tur: "plan" | "bekliyor" | "verildi" | "duzeltmede" | "bos" };
type Platform = { n: number; artis: number | null; video: number };

export async function bugunVerisi(secili?: string | null) {
  const v = await ajansOku(), s = sema.parse({ markalar: v?.icerik?.MARKALAR, kayit: v?.kayit });
  const k = s.kayit, bugun = bugunIstanbul(), simdi = yerel();
  const hepsi = s.markalar.filter((m) => !m.bos), m0 = hepsi.some((m) => m.id === secili) ? secili! : null;
  const markalar = hepsi.filter((m) => !m0 || m.id === m0), gorunur = new Set(markalar.map((m) => m.id)), ad = new Map(hepsi.map((m) => [m.id, m.ad]));
  const iceri = <T extends { m: string }>(l: T[]) => l.filter((x) => gorunur.has(x.m));

  const acik = (tur: string) => new Set((v?.notlar ?? []).filter((n) => n.tur === tur && ACIK_NOT.includes(n.durum)).map((n) => `${n.video}|${n.surum}`));
  const verilen = acik("onay"), duzeltmede = acik("duzelt");
  const kapi = iceri(k?.onay ?? []).map((x) => ({ ...x, durum: duzeltmede.has(`${x.id}|${x.surum}`) ? "duzeltmede" as const : verilen.has(`${x.id}|${x.surum}`) ? "verildi" as const : "bekliyor" as const }));
  const yayin = iceri(k?.yayin ?? []).sort((a, b) => a.t.localeCompare(b.t)), bos = iceri(k?.bos ?? []).filter((b) => b.t >= simdi);
  const hesaplar = iceri(k?.izlenme?.hesaplar ?? []);

  const platform = (m: string, yer: string): Platform | null => {
    const l = hesaplar.filter((h) => h.m === m && h.yer === yer);
    if (!l.length) return null;
    const olculen = l.filter((h) => h.once != null);
    return { n: l.reduce((t, h) => t + h.n, 0), artis: olculen.length ? olculen.reduce((t, h) => t + h.n - h.once!, 0) : null, video: l.reduce((t, h) => t + h.video, 0) };
  };
  const satirlar = markalar.map((m) => ({
    id: m.id, ad: m.ad, renk: m.renk || "#4a5570", gun: k?.son[m.id] ? Math.max(0, gunFarki(k.son[m.id], bugun)) : 0, hedef: k?.hedef[m.id] ?? null,
    onay: kapi.filter((x) => x.m === m.id && x.durum === "bekliyor").length, bugun: yayin.filter((y) => y.m === m.id && y.t.startsWith(bugun)).length,
    ig: platform(m.id, "ig"), yt: platform(m.id, "yt"),
  }));

  // Bugünün akışı: çıkanlar, sıradakiler ve boş saatler.
  const akis = [
    ...yayin.filter((y) => y.t.startsWith(bugun)).map((y) => ({ t: y.t, m: y.m, ad: y.ad as string | null, dil: y.dil, cikti: y.t < simdi })),
    ...bos.filter((b) => b.t.startsWith(bugun)).map((b) => ({ t: b.t, m: b.m, ad: null, dil: b.ne, cikti: false })),
  ].sort((a, b) => a.t.localeCompare(b.t)).map((x) => ({ ...x, saat: saat(x.t), marka: ad.get(x.m) ?? "" }));

  // Haftanın tablosu: marka × gün. Aynı videonun dilleri tek kutuda toplanır.
  const gunler = Array.from({ length: 7 }, (_, i) => gunEkle(bugun, i));
  const hafta = markalar.map((m) => ({
    id: m.id,
    hucreler: gunler.map((g) => {
      const kutu = new Map<string, Kutu & { t: string; parca: string[] }>();
      const ekle = (key: string, t: string, ad: string, parca: string, tur: Kutu["tur"]) => {
        const e = kutu.get(key) ?? { ad, etiket: "", tur, t, parca: [] };
        e.parca.push(parca); if (t < e.t) e.t = t;
        kutu.set(key, e);
      };
      for (const y of yayin) if (y.m === m.id && y.t.startsWith(g)) ekle("p" + y.ad, y.t, y.ad, `${kisaDil(y.dil)} ${kisaSaat(y.t)}`.trim(), "plan");
      for (const x of kapi) if (x.m === m.id && x.gun?.startsWith(g)) ekle(x.durum + x.ad, x.gun, x.ad, `${kisaDil(x.dil)} ${kisaSaat(x.gun)}`.trim(), x.durum);
      for (const b of bos) if (b.m === m.id && b.t.startsWith(g) && !kapi.some((x) => x.m === m.id && x.gun === b.t)) ekle("b" + b.t + b.ne, b.t, "Boş", `${kisaDil(b.ne)} ${kisaSaat(b.t)}`.trim(), "bos");
      return [...kutu.values()].sort((a, b) => a.t.localeCompare(b.t)).map(({ ad, tur, parca }): Kutu => ({ ad, tur, etiket: parca.join(" · ") }));
    }),
  }));

  // Dikkat isteyenler: yakın boş saat, hiç izlenmeyen hesap, takvimi azalan marka, biten ses kredisi.
  const dikkat: Uyari[] = [];
  for (const b of bos.filter((b) => b.t.slice(0, 10) <= gunEkle(bugun, 1)).slice(0, 2)) {
    const bekleyen = kapi.some((x) => x.m === b.m && x.gun === b.t && x.durum === "bekliyor");
    const bas = neZaman(b.t, bugun) + " boş";
    dikkat.push({ tur: "kotu", baslik: bas[0].toLocaleUpperCase("tr") + bas.slice(1), aciklama: `${ad.get(b.m) ?? ""}, ${b.ne}. ${bekleyen ? "Olurunu bekleyen video bu saate ayrıldı." : "Bu saate ayrılmış video yok."}`, yol: "/panel/hafta", bag: "Takvimde gör" });
  }
  for (const r of satirlar) for (const [yer, p] of [["ig", r.ig], ["yt", r.yt]] as const)
    if (p && p.n === 0 && p.video >= 2) dikkat.push({ tur: "kotu", baslik: `${r.ad}: ${yerAdi(yer)}’da izlenme 0`, aciklama: `${p.video} paylaşım çıktı, hiçbiri izlenmedi.`, yol: "/panel/izlenme", bag: "Hesap hesap gör" });
  for (const r of satirlar.filter((r) => r.gun <= 2))
    dikkat.push({ tur: "bilgi", baslik: `${r.ad}: ${r.gun} dolu gün kaldı`, aciklama: (r.hedef ? `Hedef ${r.hedef} gün. ` : "") + (r.onay ? `Olurunu bekleyen ${r.onay} video takvimi uzatır.` : "Olurunu bekleyen video yok."), yol: r.onay ? "/panel/videolar" : "/panel/hafta", bag: r.onay ? "Bekleyenleri gör" : "Takvimde gör" });
  const kr = k?.kredi ?? null;
  if (kr?.sesToplam && kr.ses / kr.sesToplam < 0.05)
    dikkat.push({ tur: "bilgi", baslik: "Ses kredisi azaldı", aciklama: `${bin(kr.ses)} kaldı.${kr.yenilenme ? ` Yenilenme: ${neZaman(kr.yenilenme, bugun)}.` : ""}`, yol: "/panel/izlenme", bag: "Krediyi gör" });

  const okundu = (z?: string | null) => z ? neZaman(yerel(new Date(z)), bugun) : "";
  const artislar = satirlar.flatMap((r) => [r.ig?.artis, r.yt?.artis]).filter((x): x is number => x != null);
  return {
    var: !!k, secili: m0, tumMarkalar: hepsi.map((m) => ({ id: m.id, ad: m.ad, renk: m.renk || "#4a5570" })), markalar: satirlar,
    tarih: new Date(bugun + "T12:00:00Z").toLocaleDateString("tr-TR", { timeZone: "UTC", day: "numeric", month: "long", weekday: "long" }),
    kayit: k?.zaman ? neZaman(k.zaman.slice(0, 16), bugun) : "",
    akis, bosBugun: akis.filter((x) => !x.ad).length, cikan: akis.filter((x) => x.cikti).length, yayinBugun: akis.filter((x) => x.ad).length,
    dikkat: dikkat.slice(0, 4),
    izlenme: { toplam: hesaplar.reduce((t, h) => t + h.n, 0), artis: artislar.length ? artislar.reduce((a, b) => a + b, 0) : null, okundu: okundu(k?.izlenme?.zaman) },
    kredi: kr && { goruntu: kr.goruntu, ses: kr.ses, sesToplam: kr.sesToplam ?? null, goruntuOkundu: okundu(kr.goruntuZaman), sesOkundu: okundu(kr.sesZaman), yenilenme: kr.yenilenme ? neZaman(kr.yenilenme, bugun) : "" },
    enCok: hesaplar.filter((h) => h.en && h.en.n > 0).map((h) => ({ m: h.m, ad: h.en!.ad, n: h.en!.n, yer: `${yerAdi(h.yer)}, ${h.dil}` })).sort((a, b) => b.n - a.n).slice(0, 5),
    hesaplar: hesaplar.map((h) => ({ m: h.m, hesap: h.hesap, yer: yerAdi(h.yer), dil: h.dil, n: h.n, artis: h.once == null ? null : h.n - h.once, video: h.video, takipci: h.takipci, en: h.en?.n ? h.en : null })),
    gunler: gunler.map((g, i) => ({ iso: g, bugun: i === 0, gun: new Date(g + "T12:00:00Z").toLocaleDateString("tr-TR", { timeZone: "UTC", day: "numeric", month: "short" }), hafta: new Date(g + "T12:00:00Z").toLocaleDateString("tr-TR", { timeZone: "UTC", weekday: "short" }) })),
    hafta,
  };
}
export type BugunVerisi = Awaited<ReturnType<typeof bugunVerisi>>;
