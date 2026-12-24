"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { imzaliDavet } from "@/lib/davet";
import { yoneticiIstemci } from "@/lib/supabase/admin";
import { sunucuIstemci } from "@/lib/supabase/server";

type Sonuc = { hata?: string } | undefined;

/** İmzalı davetle hesap açar, giriş yapar ve daveti kabul eder. E-posta formdan değil davetten alınır. */
export async function davetleKatil(_: Sonuc, f: FormData): Promise<Sonuc> {
  const kod = String(f.get("kod") || ""), sifre = String(f.get("sifre") || ""), ad = String(f.get("ad") || "").trim().slice(0, 80);
  if (sifre.length < 8) return { hata: "Şifre en az 8 karakter olmalı." };
  const davet = await imzaliDavet(kod, f.get("i"));
  if (!davet) return { hata: "Bu davet kullanılmış ya da süresi dolmuş. Yeni link iste." };

  const { error } = await yoneticiIstemci().auth.admin.createUser({ email: davet.email, password: sifre, email_confirm: true, user_metadata: { ad } });
  if (error) return { hata: error.code === "email_exists" ? "Bu e-postayla zaten bir hesap var. Aşağıdan giriş yapıp katıl." : `Hesap açılamadı: ${error.message}` };

  const db = await sunucuIstemci();
  const { error: g } = await db.auth.signInWithPassword({ email: davet.email, password: sifre });
  if (g) return { hata: "Hesap açıldı ama giriş yapılamadı. Aşağıdan giriş yapıp katıl." };
  const { data: alan, error: k } = await db.rpc("daveti_kabul_et", { p_kod: kod });
  if (k || !alan) return { hata: k?.message || "Davet açılamadı" };
  (await cookies()).set("ca", alan as string, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 31536000 });
  redirect("/panel");
}
