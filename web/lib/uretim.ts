import "server-only";
import { cache } from "react";
import { z } from "zod";
import { yoneticiIstemci } from "./supabase/admin";

export const ASAMA = ["", "Fikir", "Sırada", "Senaryo ve ses", "Görsel", "Kurgu", "Dil sürümleri", "Planlandı", "Yayında"];
export const MARKA = { tarih: "Masalsı Tarih", harita: "Masalsı Harita" } as const;
export type Marka = keyof typeof MARKA;

const liste = z.array(z.string().max(200)).max(50).catch([]);
/** one: önce yapılacaklar, atla: yapılmayacaklar, ozel: kullanıcının konuları, hemen: stok dolu olsa da ilk turda üretilecekler. */
const secimSema = z.object({ one: liste, atla: liste, ozel: liste, hemen: liste });
export type Secim = z.infer<typeof secimSema>;

const saat = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const ayarSema = z.object({
  hedef_gun: z.coerce.number().int().min(3).max(14).default(5),
  kredi_sinir: z.coerce.number().int().min(0).max(200).default(50),
  bakiye_uyari: z.coerce.number().int().min(0).max(2000).default(400),
  tur_sabah: saat.default("09:43"), aksam_turu: z.boolean().default(true), tur_aksam: saat.default("21:43"),
  bildirim: z.enum(["tikaninca", "gunluk", "sessiz"]).default("tikaninca"), pazar_ozeti: z.boolean().default(true),
  saat_tarih_tr: saat.default("20:00"), saat_tarih_en: saat.default("03:00"), saat_tarih_es: saat.default("03:00"),
  saat_harita_tr: saat.default("13:00"), saat_harita_en: saat.default("03:00"), saat_harita_es: saat.default("05:00"),
});
export type Ayar = z.infer<typeof ayarSema>;

const metin = z.string().nullish().transform((x) => x ?? null);
const link = metin.transform((x) => (x?.startsWith("https://") ? x : null));
const dosya = metin.transform((x) => (x && /^(kapak|video)\/[\w.-]+$/.test(x) ? x : null));
const surum = z.object({
  asama: z.number().int().min(1).max(8).catch(1), kapak: dosya, video: dosya, not: metin,
  hesap: z.record(z.string(), z.object({ g: z.string(), s: metin, d: z.string(), u: link })).catch({}),
});
const veriSema = z.object({
  durum: z.object({ zaman: z.string(), bakiye: z.number().nullish(), tikanmalar: z.array(z.object({ baslik: z.string(), detay: metin, yap: metin })).catch([]) }),
  icerik: z.object({ ogeler: z.array(z.object({ kod: z.string(), ad: z.string(), yil: metin, tarih: surum, harita: surum })) }),
  konular: z.object({ havuz: z.array(z.object({ id: z.string(), ad: z.string(), kanca: z.string(), yer: metin, kredi: z.number().nullish() })) }),
  revizeler: z.record(z.string(), z.object({ durum: z.string(), cevap: metin })).catch({}),
});

export type Video = z.infer<typeof surum> & { id: string; ad: string; yil: string | null; marka: Marka; bekleyen: number };
export type Revize = { id: string; video: string; metin: string; olusturma: string; yapildi: boolean; cevap: string | null };
export type Konu = z.infer<typeof veriSema>["konular"]["havuz"][number];

export const uretimVar = cache(async (alan: string) =>
  !!(await yoneticiIstemci().from("uretim").select("calisma_alani").eq("calisma_alani", alan).not("veri_adresi", "is", null).maybeSingle()).data);

/** Üretim ajanının yayınladığı durum + bu alandaki seçimler. Çağıran yetkiyi doğrulamış olmalı. */
export async function uretimDurumu(alan: string) {
  const db = yoneticiIstemci();
  const [{ data: u }, { data: notlar }] = await Promise.all([
    db.from("uretim").select("veri_adresi, secim, ayar").eq("calisma_alani", alan).maybeSingle(),
    db.from("revizeler").select("id, video, metin, olusturma").eq("calisma_alani", alan).order("olusturma"),
  ]);
  if (!u?.veri_adresi) return null;
  const kok = u.veri_adresi as string;
  const veri = await fetch(kok + "veri.json", { next: { revalidate: 60 }, signal: AbortSignal.timeout(8000) })
    .then(async (r) => (r.ok ? veriSema.parse(await r.json()) : null)).catch((e) => (console.error("üretim verisi okunamadı", e), null));
  const cevap = veri?.revizeler ?? {};
  const revizeler: Revize[] = (notlar || []).map((n) => ({ ...n, yapildi: cevap[n.id]?.durum === "yapildi", cevap: cevap[n.id]?.cevap ?? null }));
  const videolar: Video[] = (veri?.icerik.ogeler ?? []).flatMap((o) => (["tarih", "harita"] as const).map((marka) => {
    const v = o[marka], id = `${marka}-${o.kod}`;
    return { ...v, id, marka, ad: o.ad, yil: o.yil, kapak: v.kapak && kok + v.kapak, video: v.video && kok + v.video,
      bekleyen: revizeler.filter((r) => r.video === id && !r.yapildi).length };
  }));
  return {
    secim: secimSema.parse(u.secim ?? {}), ayar: ayarSema.catch(ayarSema.parse({})).parse(u.ayar ?? {}), revizeler, videolar,
    havuz: veri?.konular.havuz ?? [], bakiye: veri?.durum.bakiye ?? null, tikanmalar: veri?.durum.tikanmalar ?? [], zaman: veri?.durum.zaman ?? null,
  };
}
export type UretimDurumu = NonNullable<Awaited<ReturnType<typeof uretimDurumu>>>;

/** Ajanın üretim sırası: hemen, öne alınanlar, kalanlar, en sonda atlananlar. */
export function siraliKonular(havuz: Konu[], s: Secim) {
  const puan = (k: Konu) => s.atla.includes(k.id) ? 9999 : s.hemen.includes(k.id) ? s.hemen.indexOf(k.id) - 1000 : s.one.includes(k.id) ? s.one.indexOf(k.id) : 1000 + havuz.indexOf(k);
  return [...havuz].sort((a, b) => puan(a) - puan(b));
}
