import { z } from "zod";
import { ekranVerisi, notSema, notYaz, videoLinkleri } from "@/lib/ajans";
import { oturum } from "@/lib/oturum";
import { olayYaz } from "@/lib/senk";

export const dynamic = "force-dynamic";
const cevapla = (g: object, status = 200) => Response.json(g, { status, headers: { "cache-control": "no-store" } });
const YASAK = { hata: "Bu sayfayı yalnız platform yöneticisi görür." };

/** Ajans ekranının verisi. ?tam=1 içeriği de getirir, ?video=… o videonun linklerini verir. */
export async function GET(istek: Request) {
  const { profil } = await oturum();
  if (!profil?.yonetici) return cevapla(YASAK, 403);
  const s = new URL(istek.url).searchParams, video = s.get("video");
  try {
    if (video) { const v = await videoLinkleri(video); return v ? cevapla(v) : cevapla({ hata: "Video bulunamadı" }, 404); }
    return cevapla(await ekranVerisi(s.has("tam"), s.get("kayit")));
  } catch (e) { console.error("ajans", e); return cevapla({ hata: "Veri okunamadı" }, 500); }
}

/** Platform yöneticisinin notu, düzeltme isteği ya da video onayı. */
export async function POST(istek: Request) {
  const { profil } = await oturum();
  if (!profil?.yonetici) return cevapla(YASAK, 403);
  const p = notSema.safeParse(await istek.json().catch(() => null));
  if (!p.success) return cevapla({ hata: z.prettifyError(p.error) }, 400);
  try {
    const s = await notYaz(p.data, profil.id);
    if ("hata" in s) return cevapla({ hata: s.hata }, s.durum);
    await olayYaz({ kullanici: profil.id, kaynak: "panel", tur: `ajans_${p.data.tur}`, detay: { id: s.not.id, kutu: p.data.kutu, video: p.data.video ?? undefined } });
    return cevapla(s);
  } catch (e) { console.error("ajans", e); return cevapla({ hata: "Kaydedilemedi" }, 500); }
}
