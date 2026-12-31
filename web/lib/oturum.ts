import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ajansEvi } from "./adres";
import { sunucuIstemci } from "./supabase/server";
import { uretimDurumu } from "./uretim";

export type Rol = "sahip" | "yonetici" | "uye";

/** Olur adresinde açılan alanın olay kaydı. */
export const OLURDA_ACILDI = "olurda_acildi";

/** Yönetici yetkisi yalnız ajans adresinde geçer. Platform yöneticisi Olur'da sıradan bir üyedir:
    ajansın kendi markaları orada görünmez, yalnız Olur'da açtığı alanlar görünür. */
export async function oturum() {
  const db = await sunucuIstemci();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect("/giris");
  const [{ data: profil }, { data: uyelik }] = await Promise.all([
    db.from("profiller").select("id, email, ad, yonetici").eq("id", data.user.id).single(),
    db.from("uyeler").select("rol, calisma_alanlari(id, ad, hedef_gun)").eq("kullanici", data.user.id),
  ]);
  let alanlar = (uyelik || []).map((u: any) => ({ ...u.calisma_alanlari, rol: u.rol as Rol })) as { id: string; ad: string; hedef_gun: number; rol: Rol }[];
  if (profil?.yonetici && !ajansEvi(await headers())) {
    profil.yonetici = false;
    const { data: acilan } = await db.from("olaylar").select("calisma_alani").eq("tur", OLURDA_ACILDI).eq("kullanici", data.user.id);
    alanlar = alanlar.filter((a) => acilan?.some((x) => x.calisma_alani === a.id));
  }
  const secili = (await cookies()).get("ca")?.value;
  const alan = alanlar.find((a) => a.id === secili) || alanlar[0] || null;
  return { db, kullanici: data.user, profil: profil as { id: string; email: string; ad: string | null; yonetici: boolean } | null, alanlar, alan };
}

/** Panel sayfaları için: çalışma alanı yoksa kurulum sayfasına yollar. `istenen` verilirse seçili alan yerine üyesi olunan o alan kullanılır. */
export async function alanliOturum(istenen?: string | null) {
  const o = await oturum();
  const alan = istenen ? o.alanlar.find((a) => a.id === istenen) : o.alan;
  if (istenen && !alan) throw new Error("Bu alanın üyesi değilsin.");
  if (!alan) redirect("/panel/baslangic");
  return { ...o, alan, yonetebilir: alan.rol !== "uye" || !!o.profil?.yonetici };
}

/** Üretim sayfaları için: bu alanda üretim ajanı yoksa hesaplara yollar. */
export async function uretimOturumu(istenen?: string | null) {
  const o = await alanliOturum(istenen);
  const d = await uretimDurumu(o.alan.id);
  if (!d) redirect("/panel/hesaplar");
  return { ...o, d };
}
