"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ajansEvi } from "@/lib/adres";
import { sunucuIstemci } from "@/lib/supabase/server";
import { istekAdresi } from "@/lib/istekAdresi";

const guvenliYol = (y: FormDataEntryValue | null) => (typeof y === "string" && y.startsWith("/") && !y.startsWith("//") ? y : "/panel");

const postaHatasi = (e: { code?: string; message: string }) =>
  e.code === "email_address_not_authorized" ? "Olur şimdilik davetle açılıyor. Ekibinden davet linki iste."
  : e.code === "over_email_send_rate_limit" ? "Şu an çok fazla e-posta gönderildi. Bir saat sonra yeniden dene."
  : e.message;

export async function girisYap(_: unknown, f: FormData) {
  const db = await sunucuIstemci();
  const { error } = await db.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("sifre")) });
  if (error) return { hata: "E-posta ya da şifre yanlış." };
  redirect(guvenliYol(f.get("sonra")));
}

export async function kayitOl(_: unknown, f: FormData) {
  if (ajansEvi(await headers())) return { hata: "Buradan kayıt olunmuyor." };
  const db = await sunucuIstemci();
  const site = await istekAdresi();
  const sifre = String(f.get("sifre"));
  if (sifre.length < 8) return { hata: "Şifre en az 8 karakter olmalı." };
  const { data, error } = await db.auth.signUp({
    email: String(f.get("email")),
    password: sifre,
    options: { data: { ad: String(f.get("ad") || "") }, emailRedirectTo: `${site}/auth/callback?sonra=${encodeURIComponent(guvenliYol(f.get("sonra")))}` },
  });
  if (error) return { hata: postaHatasi(error) };
  if (!data.session) return { bilgi: "Onay e-postası gönderildi. Linke tıklayınca giriş yapmış olacaksınız." };
  redirect(guvenliYol(f.get("sonra")));
}

export async function sihirliLink(_: unknown, f: FormData) {
  const db = await sunucuIstemci();
  const site = await istekAdresi();
  const { error } = await db.auth.signInWithOtp({
    email: String(f.get("email")),
    options: { emailRedirectTo: `${site}/auth/callback?sonra=${encodeURIComponent(guvenliYol(f.get("sonra")))}` },
  });
  if (error) return { hata: postaHatasi(error) };
  return { bilgi: "Giriş linki e-postanıza gönderildi." };
}

/** Şifre yenileme linki. Hesabın olup olmadığını belli etmemek için cevap her zaman aynıdır. */
export async function sifremiUnuttum(_: unknown, f: FormData) {
  const db = await sunucuIstemci();
  const { error } = await db.auth.resetPasswordForEmail(String(f.get("email")), {
    redirectTo: `${await istekAdresi()}/auth/callback?sonra=${encodeURIComponent("/sifre")}`,
  });
  if (error) return { hata: postaHatasi(error) };
  return { bilgi: "Bu e-postayla bir hesap varsa şifre yenileme linki gönderildi. Gelen kutunda yoksa gereksiz postalara da bak." };
}

/** Google düğmesi yalnız GOOGLE_GIRIS=1 iken görünür; sağlayıcı Supabase'de açılmadan bu değişkeni ekleme. */
export async function googleIleGir(f: FormData) {
  const db = await sunucuIstemci();
  const { data, error } = await db.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await istekAdresi()}/auth/callback?sonra=${encodeURIComponent(guvenliYol(f.get("sonra")))}` },
  });
  redirect(error || !data.url ? "/giris?hata=google" : data.url);
}

/** Yalnız bu adresteki oturumu kapatır; Olur ve ajans birbirinden bağımsızdır. */
export async function cikis() {
  const db = await sunucuIstemci();
  await db.auth.signOut({ scope: "local" });
  redirect("/giris");
}
