import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ajansEvi, OLUR } from "@/lib/adres";
import { supabaseAcikAnahtar, supabaseAdres } from "@/lib/ayar";

// Olur adresinde hiç var olmamış gibi davranan yollar: ajans, Panel ve üretim ajanının sayfaları.
const YALNIZ_AJANS = /^\/(admin|ajans|panel\/(ajans|ajan|uretim|konular|bugun|hafta|izlenme))(\/|$)/;
// Ajans adresinde girişsiz açılan yollar. Gerisi girişe gider.
const GIRISSIZ = /^\/(giris|sifre|auth\/callback)(\/|$)/;
// Üyelere giden linkler eski adresle de paylaşılmış olabilir, hep Olur'da açılır.
const UYE_LINKI = /^\/(davet|katil|gizlilik|davet-hata)(\/|$)/;

// Adrese göre Olur'u ajanstan ayırır, her istekte Supabase oturumunu tazeler, giriş yapmamış kişiyi girişe yollar.
export async function proxy(istek: NextRequest) {
  const yol = istek.nextUrl.pathname, ajans = ajansEvi(istek.headers);
  if (yol.startsWith("/ajans/")) return ajans || yol === "/ajans/ust.css" ? NextResponse.next() : new NextResponse(null, { status: 404 });
  if (!ajans && YALNIZ_AJANS.test(yol)) return NextResponse.rewrite(new URL("/bulunamadi", istek.url));
  if (ajans && UYE_LINKI.test(yol)) return NextResponse.redirect(OLUR + yol + istek.nextUrl.search);

  let yanit = NextResponse.next({ request: istek });
  const supabase = createServerClient(supabaseAdres(), supabaseAcikAnahtar(), {
    cookies: {
      getAll: () => istek.cookies.getAll(),
      setAll: (liste) => {
        for (const { name, value } of liste) istek.cookies.set(name, value);
        yanit = NextResponse.next({ request: istek });
        for (const { name, value, options } of liste) yanit.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const git = (hedef: string, sonra?: string) => {
    const u = istek.nextUrl.clone();
    u.pathname = hedef;
    if (sonra) u.searchParams.set("sonra", sonra);
    const y = NextResponse.redirect(u);
    for (const c of yanit.cookies.getAll()) y.cookies.set(c);
    return y;
  };
  if (ajans) {
    if (GIRISSIZ.test(yol)) return yanit;
    if (!data.user) return git("/giris", yol === "/" ? undefined : yol);
    const { data: p } = await supabase.from("profiller").select("yonetici").eq("id", data.user.id).maybeSingle();
    if (!p?.yonetici) return NextResponse.redirect(OLUR);
    return yol === "/" || yol === "/panel" ? git("/panel/bugun") : yanit;
  }
  if (data.user && yol === "/") return git("/panel");
  if (!data.user && yol.startsWith("/panel")) return git("/giris", yol);
  return yanit;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/|favicon.ico|(?!ajans/).*\\.(?:png|jpg|svg|webmanifest)$).*)"],
};
