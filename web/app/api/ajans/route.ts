import { z } from "zod";
import { ajanVerisi, belgeYaz, kayitSema, kayitYaz } from "@/lib/ajans";
import { ajanDogrula } from "@/lib/mcp";
import { yoneticiIstemci } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
const cevapla = (g: object, status = 200) => Response.json(g, { status, headers: { "cache-control": "no-store" } });

/** Üretim ajanı: ajans ekranından yazılan açık notlar ve onaylar. */
export async function GET(istek: Request) {
  if (!(await ajanDogrula(istek))) return cevapla({ hata: "Yetki yok" }, 401);
  try { return cevapla(await ajanVerisi()); } catch (e) { return cevapla({ hata: (e as Error).message }, 500); }
}

const nesne = z.record(z.string(), z.unknown());
const govde = z.discriminatedUnion("islem", [
  z.object({ islem: z.literal("kayit"), veri: kayitSema }),
  z.object({ islem: z.literal("belge"), ad: z.enum(["icerik", "mudur", "kaynak"]), veri: nesne }),
  z.object({ islem: z.literal("not"), id: z.uuid(), durum: z.enum(["iletildi", "ajanda", "soru", "yapildi", "reddedildi"]), cevap: z.string().trim().min(1).max(1000).optional() }),
]);

/** Ekranı günceller ya da bir nota cevap yazar. Not ve onay EKLEYEMEZ, metnini değiştiremez: onları yalnız platform yöneticisi panelden yazar. */
export async function POST(istek: Request) {
  if (!(await ajanDogrula(istek))) return cevapla({ hata: "Yetki yok" }, 401);
  const p = govde.safeParse(await istek.json().catch(() => null));
  if (!p.success) return cevapla({ hata: "Geçersiz istek", ayrinti: z.prettifyError(p.error) }, 400);
  const g = p.data;
  if (g.islem === "kayit") {
    try { const s = await kayitYaz(g.veri); return cevapla("hata" in s ? s : { tamam: true, ...s }, "hata" in s ? 409 : 200); } catch (e) { return cevapla({ hata: (e as Error).message }, 500); }
  }
  if (g.islem === "belge") { const hata = await belgeYaz(g.ad, g.veri); return hata ? cevapla({ hata }, 500) : cevapla({ tamam: true }); }
  const { data, error } = await yoneticiIstemci().from("ajans_notlar").update({ durum: g.durum, ...(g.cevap ? { cevap: g.cevap, cevap_zamani: new Date().toISOString() } : {}) }).eq("id", g.id).neq("durum", "reddedildi").select("id").maybeSingle();
  if (error) return cevapla({ hata: error.message }, 500);
  return data ? cevapla({ tamam: true }) : cevapla({ hata: "Açık böyle bir not yok" }, 404);
}
