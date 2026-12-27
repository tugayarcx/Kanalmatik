import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { sunucuIstemci } from "@/lib/supabase/server";

// İki dönüş yolu var: `code` yalnız isteği başlatan tarayıcıda, posta şablonundaki `token_hash` her cihazda çalışır.
export async function GET(istek: NextRequest) {
  const u = istek.nextUrl;
  const kod = u.searchParams.get("code"), ozet = u.searchParams.get("token_hash"), tur = u.searchParams.get("type");
  const sonra = u.searchParams.get("sonra") || "/panel";
  const git = (yol: string) => NextResponse.redirect(new URL(yol, u.origin));
  const db = await sunucuIstemci();
  const { error } = kod ? await db.auth.exchangeCodeForSession(kod)
    : ozet && tur ? await db.auth.verifyOtp({ token_hash: ozet, type: tur as EmailOtpType })
    : { error: true };
  if (error) return git("/giris?hata=link");
  return git(sonra.startsWith("/") && !sonra.startsWith("//") ? sonra : "/panel");
}
