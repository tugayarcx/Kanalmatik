import { randomBytes } from "node:crypto";
import { OLUR } from "@/lib/adres";
import { metaKimligi } from "@/lib/dogrudan";
import { olayYaz } from "@/lib/senk";
import { yoneticiIstemci } from "@/lib/supabase/admin";
import { isleriGuncelle, planliIsler } from "@/lib/yayin";

/** Meta'nın bildirimleri: "kaldir" kişi izni geri alınca, "sil" verisinin silinmesini isteyince gelir. İkisinde de bağlantı ve ondan gelen her şey silinir. */
export async function POST(istek: Request, { params }: { params: Promise<{ islem: string }> }) {
  const { islem } = await params;
  if (islem !== "kaldir" && islem !== "sil") return new Response("yok", { status: 404 });
  const f = await istek.formData().catch(() => null), kimlik = metaKimligi(f?.get("signed_request"));
  if (!kimlik) return Response.json({ hata: "imza geçersiz" }, { status: 400 });
  const db = yoneticiIstemci();
  for (const sutun of ["uygulama_kimlik", "dis_kimlik"]) {
    const { data: bs } = await db.from("baglantilar").select("id").eq("tur", "instagram").eq(sutun, kimlik);
    const isler = (await Promise.all((bs || []).map((b) => planliIsler(b.id)))).flatMap((x) => x ?? []);
    const { error } = await db.from("baglantilar").delete().eq("tur", "instagram").eq(sutun, kimlik);
    if (error) return Response.json({ hata: "silinemedi" }, { status: 500 });
    await isleriGuncelle(isler);
  }
  const kod = randomBytes(8).toString("hex");
  await olayYaz({ kaynak: "instagram", tur: "instagram_verisi_silindi", detay: { kod } });
  return Response.json(islem === "sil" ? { url: `${OLUR}/gizlilik?silme=${kod}`, confirmation_code: kod } : { tamam: true });
}
