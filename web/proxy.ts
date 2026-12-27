import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAcikAnahtar, supabaseAdres } from "@/lib/ayar";

// Her istekte Supabase oturumunu tazeler; giriş yapmamış kullanıcıyı panelden açık sayfaya ya da girişe yollar.
export async function proxy(istek: NextRequest) {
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
  const yol = istek.nextUrl.pathname;
  const git = (hedef: string) => {
    const u = istek.nextUrl.clone();
    u.pathname = hedef;
    const y = NextResponse.redirect(u);
    for (const c of yanit.cookies.getAll()) y.cookies.set(c);
    return y;
  };
  // Hesaplar, takvim, üretim ve konuların girişsiz sürümü var. Girişli kişi panele, girişsiz kişi açık sayfaya gider.
  const ortak = /^(\/panel)?(\/takvim|\/uretim(?:\/[\w-]+)?|\/konular)?\/?$/.exec(yol);
  // Platform yöneticisinin ana sayfası ajans ekranıdır.
  if (data.user && (yol === "/" || yol === "/panel")) {
    const { data: p } = await supabase.from("profiller").select("yonetici").eq("id", data.user.id).maybeSingle();
    if (p?.yonetici) return git("/panel/ajans");
  }
  if (ortak && !!data.user !== !!ortak[1]) {
    return git((data.user ? "/panel" : "") + (ortak[2] ?? "") || "/");
  }
  if (!data.user && (yol.startsWith("/panel") || yol.startsWith("/admin"))) {
    const u = istek.nextUrl.clone();
    u.pathname = "/giris";
    u.searchParams.set("sonra", yol);
    return NextResponse.redirect(u);
  }
  return yanit;
}

export const config = {
  matcher: ["/((?!_next/static|ajans/|_next/image|api/|favicon.ico|.*\\.(?:png|jpg|svg|webmanifest)$).*)"],
};
