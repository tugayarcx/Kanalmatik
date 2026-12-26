import "server-only";
import { alanDurumu } from "./durum";
import { arkadaTazele } from "./senk";
import { yoneticiIstemci } from "./supabase/admin";

/** Girişsiz görünen çalışma alanının id'si; yoksa null. */
export async function acikAlan() {
  const { data } = await yoneticiIstemci().from("calisma_alanlari").select("id").eq("herkese_acik", true).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/** Ziyaretçiye gösterilecek veri: yalnız açık alanın hesapları ve takvimi, hata ayrıntıları olmadan. */
export async function acikDurum() {
  const id = await acikAlan();
  if (!id) return null;
  const tazeleniyor = await arkadaTazele(id, 10);
  const d = await alanDurumu(yoneticiIstemci(), id);
  const gizle = <T extends { hata?: string | null }>(l: T[]) => l.map((p) => ({ ...p, hata: null }));
  return { ...d, tazeleniyor, paylasimlar: gizle(d.paylasimlar), hesaplar: d.hesaplar.map((h) => ({ ...h, hatalar: gizle(h.hatalar) })) };
}
