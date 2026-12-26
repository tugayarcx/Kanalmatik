import "server-only";
import { redirect } from "next/navigation";
import { alanDurumu } from "./durum";
import { arkadaTazele } from "./senk";
import { yoneticiIstemci } from "./supabase/admin";
import { uretimDurumu, uretimVar } from "./uretim";

/** Girişsiz görünen çalışma alanının id'si; yoksa null. */
export async function acikAlan() {
  const { data } = await yoneticiIstemci().from("calisma_alanlari").select("id").eq("herkese_acik", true).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/** Ziyaretçiye gösterilecek veri: yalnız açık alanın hesapları ve takvimi, hata ayrıntıları olmadan. */
export async function acikDurum() {
  const id = await acikAlan();
  if (!id) return null;
  const [tazeleniyor, d, uretim] = await Promise.all([arkadaTazele(id, 10), alanDurumu(yoneticiIstemci(), id), uretimVar(id)]);
  const gizle = <T extends { hata?: string | null }>(l: T[]) => l.map((p) => ({ ...p, hata: null }));
  return { ...d, tazeleniyor, uretim, paylasimlar: gizle(d.paylasimlar), hesaplar: d.hesaplar.map((h) => ({ ...h, hatalar: gizle(h.hatalar) })) };
}

/** Girişsiz üretim sayfaları. Açık alan ya da üretim ajanı yoksa ana sayfaya yollar. */
export async function acikUretim() {
  const id = await acikAlan();
  const d = id && await uretimDurumu(id);
  if (!d) redirect("/");
  return d;
}
