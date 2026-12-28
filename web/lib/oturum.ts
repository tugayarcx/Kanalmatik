import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ajansEvi } from "./adres";
import { sunucuIstemci } from "./supabase/server";
import { uretimDurumu } from "./uretim";

export type Rol = "sahip" | "yonetici" | "uye";

/** Yönetici yetkisi yalnız ajans adresinde geçer. Platform yöneticisi de Olur'a girince kendi markalarının üyesidir. */
export async function oturum() {
  const db = await sunucuIstemci();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect("/giris");
  const [{ data: profil }, { data: uyelik }] = await Promise.all([
    db.from("profiller").select("id, email, ad, yonetici").eq("id", data.user.id).single(),
    db.from("uyeler").select("rol, calisma_alanlari(id, ad, hedef_gun)").eq("kullanici", data.user.id),
  ]);
  const alanlar = (uyelik || []).map((u: any) => ({ ...u.calisma_alanlari, rol: u.rol as Rol })) as { id: string; ad: string; hedef_gun: number; rol: Rol }[];
  const secili = (await cookies()).get("ca")?.value;
  const alan = alanlar.find((a) => a.id === secili) || alanlar[0] || null;
  if (profil && !ajansEvi(await headers())) profil.yonetici = false;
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
