import { NextResponse, type NextRequest } from "next/server";
import { sunucuIstemci } from "@/lib/supabase/server";

export async function GET(istek: NextRequest) {
  const u = istek.nextUrl;
  const kod = u.searchParams.get("code");
  const sonra = u.searchParams.get("sonra") || "/panel";
  if (kod) {
    const db = await sunucuIstemci();
    await db.auth.exchangeCodeForSession(kod);
  }
  const hedef = sonra.startsWith("/") && !sonra.startsWith("//") ? sonra : "/panel";
  return NextResponse.redirect(new URL(hedef, u.origin));
}
