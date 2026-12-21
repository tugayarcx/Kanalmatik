"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { sunucuIstemci } from "@/lib/supabase/server";

const guvenliYol = (y: FormDataEntryValue | null) => (typeof y === "string" && y.startsWith("/") && !y.startsWith("//") ? y : "/panel");

export async function girisYap(_: unknown, f: FormData) {
  const db = await sunucuIstemci();
  const { error } = await db.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("sifre")) });
  if (error) return { hata: "E-posta ya da şifre yanlış." };
  redirect(guvenliYol(f.get("sonra")));
}

export async function kayitOl(_: unknown, f: FormData) {
  const db = await sunucuIstemci();
  const site = process.env.NEXT_PUBLIC_SITE_URL || `https://${(await headers()).get("host")}`;
  const sifre = String(f.get("sifre"));
  if (sifre.length < 8) return { hata: "Şifre en az 8 karakter olmalı." };
  const { data, error } = await db.auth.signUp({
    email: String(f.get("email")),
    password: sifre,
    options: { data: { ad: String(f.get("ad") || "") }, emailRedirectTo: `${site}/auth/callback?sonra=${encodeURIComponent(guvenliYol(f.get("sonra")))}` },
  });
  if (error) return { hata: error.message };
  if (!data.session) return { bilgi: "Onay e-postası gönderildi. Linke tıklayınca giriş yapmış olacaksınız." };
  redirect(guvenliYol(f.get("sonra")));
}

export async function sihirliLink(_: unknown, f: FormData) {
  const db = await sunucuIstemci();
  const site = process.env.NEXT_PUBLIC_SITE_URL || `https://${(await headers()).get("host")}`;
  const { error } = await db.auth.signInWithOtp({
    email: String(f.get("email")),
    options: { emailRedirectTo: `${site}/auth/callback?sonra=${encodeURIComponent(guvenliYol(f.get("sonra")))}` },
  });
  if (error) return { hata: error.message };
  return { bilgi: "Giriş linki e-postanıza gönderildi." };
}

export async function cikis() {
  const db = await sunucuIstemci();
  await db.auth.signOut();
  redirect("/giris");
}
