import type { SupabaseClient } from "@supabase/supabase-js";
import { acilmadi } from "./hesap";
import { bugunIstanbul, gunEkle, pilHesapla, type PaylasimSatiri } from "./pil";

export type HesapDurumu = {
  id: string; kaynak_id: string; kanal: string; dil: string; platform: string; kullanici_adi: string | null; gorunen_ad: string | null;
  hazir: number; son: string | null; bos: string[]; hatalar: PaylasimSatiri[];
};

/** Çalışma alanının hesapları + pil + takvim (dünden 13 gün ileriye). Çağıran yetkiyi doğrulamış olmalı. */
export async function alanDurumu(db: SupabaseClient, calismaAlani: string) {
  const bugun = bugunIstanbul();
  const [{ data: ca }, { data: hesaplar }, { data: pays }] = await Promise.all([
    db.from("calisma_alanlari").select("id, ad, hedef_gun").eq("id", calismaAlani).single(),
    db.from("hesaplar").select("id, kaynak_id, kanal, dil, platform, kullanici_adi, gorunen_ad, aktif").eq("calisma_alani", calismaAlani).eq("aktif", true).order("kanal").order("dil").order("platform"),
    db.from("paylasimlar").select("id, kaynak_id, video, hesap, yerel_gun, yerel_saat, zaman, durum, baslik, url, hata")
      .eq("calisma_alani", calismaAlani).gte("yerel_gun", gunEkle(bugun, -7)).lte("yerel_gun", gunEkle(bugun, 30)).neq("durum", "canceled").order("zaman"),
  ]);
  const grup = new Map<string, PaylasimSatiri[]>();
  for (const p of (pays || []) as PaylasimSatiri[]) (grup.get(p.hesap) || grup.set(p.hesap, []).get(p.hesap)!).push(p);
  const liste: HesapDurumu[] = (hesaplar || []).map((h: any) => ({ ...h, ...pilHesapla(grup.get(h.id) || []) }));
  const gunler = Array.from({ length: 14 }, (_, i) => gunEkle(bugun, i - 1));
  return { alan: ca as { id: string; ad: string; hedef_gun: number } | null, hesaplar: liste.filter((h) => !acilmadi(h)), bekleyen: liste.filter(acilmadi), paylasimlar: (pays || []) as PaylasimSatiri[], gunler, bugun };
}
