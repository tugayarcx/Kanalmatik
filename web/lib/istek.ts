import "server-only";
import { z } from "zod";
import { yoneticiIstemci } from "./supabase/admin";

/** Alanın marka bilgisi: onaylanan hali her videoda ajana verilir. */
export const MARKA_ALANLARI = [
  ["tanim", "Marka nedir, kime sesleniyor?", "ör. Tarihi haritada gezdiren uygulama. 18-35 yaş, meraklı ama akademik değil."],
  ["prompt", "Her videoda geçerli ana prompt", "Her videonun uyması gereken yönerge."],
  ["bicim", "Süre, dil ve platform", "ör. 22-23 saniye, Türkçe ve İngilizce, Instagram Reels ve YouTube Shorts."],
  ["gorsel", "Görünüm ve tarz", "Renkler, yazı tipi, örnek video linkleri."],
  ["ses", "Anlatım ve ses", "ör. Sıcak, hikâye anlatır gibi. Kadın sesi."],
  ["kurallar", "Kurallar ve yasaklar", "Ne kesinlikle olmasın, hangi iddia kontrol edilsin?"],
] as const;
const alan = z.string().max(4000).catch("").default("");
export const markaSema = z.object({ tanim: alan, prompt: alan, bicim: alan, gorsel: alan, ses: alan, kurallar: alan });
export type MarkaBilgisi = z.infer<typeof markaSema>;

export const DILLER = { tr: "Türkçe", en: "İngilizce", es: "İspanyolca" } as const;
/** Bir üyenin toplam deneme videosu ve bir video için bir günde isteyebileceği düzeltme. */
export const DENEME_HAKKI = 3, GUNLUK_DUZELTME = 3;
export const HAK_BITTI = `${DENEME_HAKKI} deneme videonun hepsini kullandın. Üyelik açılınca devam edebilirsin.`;
/** Üyenin kalan deneme videosu. Reddedilen ya da onay beklerken silinen istek haktan düşmez. */
export async function kalanHak(kullanici: string) {
  const { count, error } = await yoneticiIstemci().from("isler").select("id", { count: "exact", head: true }).eq("yazan", kullanici).neq("durum", "reddedildi");
  if (error) throw new Error(error.message);
  return Math.max(0, DENEME_HAKKI - (count ?? 0));
}
export const hakYazisi = (kalan: number) => kalan === DENEME_HAKKI ? `${DENEME_HAKKI} deneme videosu isteyebilirsin.` : kalan ? `${DENEME_HAKKI} deneme videondan ${kalan} tanesi kaldı.` : HAK_BITTI;
/** Bir alanda aynı anda onay bekleyebilecek istek sayısı. */
export const EN_COK_BEKLEYEN = 20;
export const IS_DURUMU: Record<string, [renk: string, ad: string]> = {
  bekliyor: ["uyari", "onay bekliyor"], onaylandi: ["iyi", "onaylandı, sırada"], yapiliyor: ["iyi", "yapılıyor"], hazir: ["iyi", "hazır"],
  planlandi: ["iyi", "planlandı"], yayinda: ["iyi", "yayında"], reddedildi: ["kotu", "reddedildi"],
};
export type Is = {
  id: string; calisma_alani: string; baslik: string; prompt: string; diller: string[]; istenen_gun: string | null; durum: string; kredi_sinir: number | null;
  onizleme: string | null; cevap: string | null; yayin_onayi: string | null; duzeltme: string | null; yazan: string | null; olusturma: string; ekler?: unknown; onay_zamani?: string | null;
};
export const IS_SUTUNLARI = "id, calisma_alani, baslik, prompt, diller, istenen_gun, durum, kredi_sinir, onizleme, cevap, yayin_onayi, duzeltme, yazan, olusturma, ekler";

/** Videosu hazır olan bir iş için üyenin istediği ve onay bekleyen düzeltme. */
export const DUZELTME_SUTUNLARI = "durum, onizleme, duzeltme";
export const duzeltmeIstegi = (i: Pick<Is, "durum" | "onizleme" | "duzeltme">) => i.durum === "bekliyor" && !!i.onizleme && !!i.duzeltme;

/** Görüntü (Higgsfield) ve ses (ElevenLabs) kredileri farklı değerdedir, toplanmaz. */
export type Harcama = { goruntu: number; ses: number };
const BOS: Harcama = { goruntu: 0, ses: 0 };

/** Verilen satırların kredi toplamı, seçilen anahtara göre. */
export const krediTopla = (l: { is_id: string | null; calisma_alani: string; kredi: number | string; ses: number | string }[] | null, neye: "is_id" | "calisma_alani") => {
  const t = new Map<string, Harcama>();
  for (const x of l || []) if (x[neye]) {
    const e = t.get(x[neye]!) ?? BOS;
    t.set(x[neye]!, { goruntu: e.goruntu + Number(x.kredi), ses: e.ses + Number(x.ses) });
  }
  return (id: string) => t.get(id) ?? BOS;
};

/** Platform yöneticisinin kararını bekleyenler. `onay`: istek ve marka değişikliği (Yönetim). `hazir`: izlenecek hazır video (Sohbet). */
export async function bekleyenSayisi() {
  const db = yoneticiIstemci();
  const [a, b, c] = await Promise.all([
    db.from("isler").select("id", { count: "exact", head: true }).eq("durum", "bekliyor"),
    db.from("uretim").select("calisma_alani", { count: "exact", head: true }).not("marka_taslak", "is", null),
    db.from("isler").select("id", { count: "exact", head: true }).eq("durum", "hazir").not("onizleme", "is", null).is("yayin_onayi", null).is("duzeltme", null),
  ]);
  return { onay: (a.count ?? 0) + (b.count ?? 0), hazir: c.count ?? 0 };
}
