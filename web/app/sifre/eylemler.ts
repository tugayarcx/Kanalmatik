"use server";
import { redirect } from "next/navigation";
import { sunucuIstemci } from "@/lib/supabase/server";

export async function sifreYenile(_: unknown, f: FormData): Promise<{ hata?: string } | undefined> {
  const sifre = String(f.get("sifre") || "");
  if (sifre.length < 8) return { hata: "Şifre en az 8 karakter olmalı." };
  const db = await sunucuIstemci();
  const { error } = await db.auth.updateUser({ password: sifre });
  if (error)
    return { hata: error.code === "same_password" ? "Bu zaten şimdiki şifren. Başka bir şifre yaz."
      : error.code === "weak_password" ? "Bu şifre kolay tahmin edilir. Daha uzun bir şifre yaz."
      : "Şifre değiştirilemedi. Yeni bir link isteyip yeniden dene." };
  redirect("/panel");
}
