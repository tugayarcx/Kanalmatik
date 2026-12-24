import { NextResponse, type NextRequest } from "next/server";
import { sunucuIstemci } from "@/lib/supabase/server";

// Davet linki: giriş yoksa kayda yollar; varsa daveti kabul edip panele götürür.
export async function GET(istek: NextRequest, { params }: { params: Promise<{ kod: string }> }) {
  const { kod } = await params;
  const db = await sunucuIstemci();
  const { data } = await db.auth.getUser();
  const git = (yol: string) => NextResponse.redirect(new URL(yol, istek.nextUrl.origin));
  const imza = istek.nextUrl.searchParams.get("i");
  if (!data.user && imza) return git(`/katil/${encodeURIComponent(kod)}?i=${encodeURIComponent(imza)}`);
  if (!data.user) return git(`/giris?kayit=1&sonra=${encodeURIComponent("/davet/" + kod)}`);
  const { data: alan, error } = await db.rpc("daveti_kabul_et", { p_kod: kod });
  if (error || !alan) return git(`/davet-hata?m=${encodeURIComponent(error?.message || "Davet açılamadı")}`);
  const y = git("/panel");
  y.cookies.set("ca", alan as string, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 31536000 });
  return y;
}
