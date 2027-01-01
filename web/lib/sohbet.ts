import "server-only";
import { ekOku, ekYazisi } from "./ekler";
import { DILLER, duzeltmeIstegi, IS_SUTUNLARI, markaSema, type Is } from "./istek";
import { alanDurumu } from "./durum";
import type { oturum } from "./oturum";
import { gunEkle } from "./pil";
import { arkadaTazele } from "./senk";
import { yoneticiIstemci } from "./supabase/admin";
import { MARKA, siraliKonular, uretimDurumu, type Marka, type UretimDurumu } from "./uretim";
import type { HesapSatiri, HaftaGunu, Kart, SohbetVerisi } from "./sohbetTipleri";

type Oturum = Awaited<ReturnType<typeof oturum>>;

const GUN = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const sade = (s: string) => s.toLocaleLowerCase("tr").replaceAll("ı", "i").trim();
export const markaBul = (kanal: string) => (Object.keys(MARKA) as Marka[]).find((m) => sade(MARKA[m]) === sade(kanal));
export const gunYaz = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" });
const dilYaz = (l: string[]) => l.map((d) => DILLER[d as keyof typeof DILLER] ?? d).join(", ");

/** Üyesi olunan bütün alanların durumu. Sohbet tek ekrandır: alan seçtirmez. */
export async function alanlariOku(o: Oturum) {
  return Promise.all(o.alanlar.map(async (alan) => {
    const [tazeleniyor, d, u, { data: isler }] = await Promise.all([
      arkadaTazele(alan.id, 10), alanDurumu(o.db, alan.id), uretimDurumu(alan.id),
      o.db.from("isler").select(IS_SUTUNLARI).eq("calisma_alani", alan.id).order("olusturma", { ascending: false }).limit(30),
    ]);
    return { alan, tazeleniyor, d, u, isler: (isler || []) as Is[] };
  }));
}
type AlanOkumasi = Awaited<ReturnType<typeof alanlariOku>>[number];

/** Bir kanalın aynı dildeki Instagram ve YouTube hesapları tek satırdır; az olanın günü yazılır. */
function satirlar({ alan, d }: AlanOkumasi): (HesapSatiri & { kanal: string; dil: string; hesaplar: string[] })[] {
  const g = new Map<string, typeof d.hesaplar>();
  for (const h of d.hesaplar) g.set(`${h.kanal}|${h.dil}`, [...(g.get(`${h.kanal}|${h.dil}`) ?? []), h]);
  return [...g].map(([k, l]) => ({ id: `${alan.id}|${k}`, ad: `${l[0].kanal} ${l[0].dil.toUpperCase()}`, gun: Math.min(...l.map((h) => h.hazir)), hedef: d.alan?.hedef_gun ?? 7,
    hata: l.reduce((t, h) => t + h.hatalar.length, 0), kanal: l[0].kanal, dil: l[0].dil, hesaplar: l.map((h) => h.id) }));
}

/** Planlanmış videonun kartı: izlenir, gerekirse düzeltme istenir. */
function videoKarti(alan: string, u: UretimDurumu, id: string, yonetici: boolean): Kart | null {
  const v = u.videolar.find((x) => x.id === id);
  if (!v) return null;
  const [ad, ...alt] = v.ad.split(": "), ilk = Object.values(v.hesap).filter((h) => h.d !== "published").sort((a, b) => (a.g + a.s).localeCompare(b.g + b.s))[0];
  return { id: v.id, tur: "video", alan, ad, alt: MARKA[v.marka], metin: alt.join(": ") || null, video: v.video, kapak: v.kapak,
    not: ilk ? `${gunYaz(ilk.g)}${ilk.s ? ` ${ilk.s}` : ""} için planlı, kendiliğinden çıkar.` : "Yayında.", duzeltilir: yonetici };
}

function isKarti(alan: string, i: Is): Kart {
  const alt = [alan, dilYaz(i.diller), i.istenen_gun && gunYaz(i.istenen_gun)].filter(Boolean).join(", ");
  const video = i.onizleme && /\.mp4(\?|$)/.test(i.onizleme) ? i.onizleme : null;
  return i.durum === "hazir"
    ? { id: i.id, tur: "hazir", alan: i.calisma_alani, ad: i.baslik, alt, metin: i.cevap, video, kapak: null, link: video ? null : i.onizleme, duzeltilir: true }
    : { id: i.id, tur: "bekliyor", alan: i.calisma_alani, ad: i.baslik, alt, metin: duzeltmeIstegi(i) ? `Hazır video için istenen düzeltme: ${i.duzeltme}` : i.prompt + ekYazisi(ekOku(i.ekler)), video: duzeltmeIstegi(i) ? video : null, kapak: null, kredi: i.kredi_sinir ?? 50, duzeltilir: false };
}

export async function sohbetVerisi(o: Oturum): Promise<SohbetVerisi> {
  const alanlar = await alanlariOku(o), yonetici = !!o.profil?.yonetici;
  const tum = alanlar.flatMap((a) => satirlar(a).map((s) => ({ ...s, a, marka: markaBul(s.kanal) })));
  const bugun = alanlar[0]?.d.bugun ?? "";
  const hafta: HaftaGunu[] = Array.from({ length: 7 }, (_, i) => gunEkle(bugun, i)).map((iso) => ({
    iso, no: +iso.slice(8), ad: GUN[new Date(iso + "T12:00:00Z").getUTCDay()],
    hucre: tum.map((s) => {
      const p = s.a.d.paylasimlar.filter((x) => x.yerel_gun === iso && s.hesaplar.includes(x.hesap));
      if (!p.length) return null;
      const v = s.marka && s.a.u?.videolar.find((x) => x.marka === s.marka && ["ig", "yt"].some((pl) => x.hesap[`${s.marka}-${s.dil}-${pl}`]?.g === iso));
      return { ad: v ? v.ad.split(": ")[0] : p[0].baslik || "Planlı", saat: p[0].yerel_saat, hata: p.some((x) => x.durum === "failed"), kapak: v ? v.kapak : null, kart: v ? v.id : null };
    }),
  }));
  const ids = [...new Set(hafta.flatMap((g) => g.hucre.flatMap((h) => h?.kart ?? [])))];
  const videolar = ids.flatMap((id) => alanlar.flatMap((a) => (a.u && videoKarti(a.alan.id, a.u, id, yonetici)) || []));
  // Karar yalnız platform yöneticisinindir: önce izlenecek hazır videolar, sonra başkalarının istekleri.
  const kararlar = !yonetici ? [] : (["hazir", "bekliyor"] as const).flatMap((durum) => alanlar.flatMap(({ alan, isler }) =>
    isler.filter((i) => i.durum === durum && (durum === "bekliyor" || (i.onizleme && !i.yayin_onayi && !i.duzeltme))).map((i) => isKarti(alan.ad, i))));
  const saat = +new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Istanbul", hour: "2-digit", hourCycle: "h23" }).format(new Date());
  return {
    selam: `${saat < 5 ? "İyi geceler" : saat < 12 ? "Günaydın" : saat < 18 ? "Merhaba" : "İyi akşamlar"}${o.profil?.ad ? ` ${o.profil.ad.split(" ")[0]}` : ""}`,
    bugun, hesaplar: tum.map(({ id, ad, gun, hedef, hata }) => ({ id, ad, gun, hedef, hata })), hafta, videolar, kararlar,
    alanlar: o.alanlar.map(({ id, ad }) => ({ id, ad })), yonetici, claude: claudeAcik(o), tazeleniyor: alanlar.some((a) => a.tazeleniyor),
  };
}

/** Serbest yazı Claude API ücreti yazar: anahtar yoksa ya da kişi platform yöneticisi değilse kapalıdır. */
export const claudeAcik = (o: Oturum) => !!process.env.ANTHROPIC_API_KEY && !!o.profil?.yonetici;

/** Claude'a verilen bilgi. `sabit` seyrek değişir (önbelleğe girer), `guncel` her soruda tazedir. */
export async function claudeBaglami(o: Oturum) {
  const [alanlar, { data: markalar }] = await Promise.all([alanlariOku(o),
    yoneticiIstemci().from("uretim").select("calisma_alani, marka").in("calisma_alani", o.alanlar.map((a) => a.id)).order("calisma_alani")]);
  const sabit = (markalar || []).map((m) => ({ alan: o.alanlar.find((a) => a.id === m.calisma_alani)?.ad, marka: markaSema.parse(m.marka ?? {}) }));
  const guncel = {
    bugun: gunYaz(alanlar[0]?.d.bugun ?? ""), bugun_iso: alanlar[0]?.d.bugun,
    alanlar: alanlar.map((a) => ({
      ad: a.alan.ad,
      hesaplar: satirlar(a).map((s) => ({ ad: s.ad, hazir_gun: s.gun, hedef: s.hedef, hata: s.hata || undefined })),
      onumuzdeki_paylasimlar: [...new Set(a.d.paylasimlar.filter((p) => p.yerel_gun >= a.d.bugun).map((p) => {
        const h = a.d.hesaplar.find((x) => x.id === p.hesap);
        return h && `${p.yerel_gun} ${p.yerel_saat ?? ""} ${h.kanal} ${h.dil}: ${p.baslik ?? "adsız"}`;
      }).filter(Boolean))].slice(0, 60),
      istekler: a.isler.slice(0, 15).map((i) => ({ baslik: i.baslik, durum: i.durum, istenen_gun: i.istenen_gun, cevap: i.cevap })),
      ornek_videolar: a.u ? (Object.keys(MARKA) as Marka[]).map((m) => ({ tarz: MARKA[m], adres: a.u!.videolar.filter((v) => v.marka === m && v.video).slice(-2).map((v) => v.video) })) : undefined,
      yapilmis_konular: a.u?.videolar.filter((v) => v.asama >= 3).map((v) => `${MARKA[v.marka]}: ${v.ad}`),
      konu_havuzu: a.u ? siraliKonular(a.u.havuz, a.u.secim).filter((k) => !a.u!.secim.atla.includes(k.id)).slice(0, 15).map((k) => `${k.ad}: ${k.kanca}`) : undefined,
    })),
  };
  return { sabit, guncel };
}
