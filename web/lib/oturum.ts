import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sunucuIstemci } from "./supabase/server";
import { uretimDurumu } from "./uretim";

export type Rol = "sahip" | "yonetici" | "uye";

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
  return { db, kullanici: data.user, profil: profil as { id: string; email: string; ad: string | null; yonetici: boolean } | null, alanlar, alan };
}

/** Panel sayfaları için: çalışma alanı yoksa kurulum sayfasına yollar. */
export async function alanliOturum() {
  const o = await oturum();
  if (!o.alan) redirect("/panel/baslangic");
  return { ...o, alan: o.alan, yonetebilir: o.alan.rol !== "uye" || !!o.profil?.yonetici };
}

/** Üretim sayfaları için: bu alanda üretim ajanı yoksa hesaplara yollar. */
export async function uretimOturumu() {
  const o = await alanliOturum();
  const d = await uretimDurumu(o.alan.id);
  if (!d) redirect("/panel");
  return { ...o, d };
}
