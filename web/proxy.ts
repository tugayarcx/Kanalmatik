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
  // Hesaplar, takvim, üretim ve konuların girişsiz sürümü var. Girişli kişi panele, girişsiz kişi açık sayfaya gider.
  const ortak = /^(\/panel)?(\/takvim|\/uretim(?:\/[\w-]+)?|\/konular)?\/?$/.exec(yol);
  if (ortak && !!data.user !== !!ortak[1]) {
    const u = istek.nextUrl.clone();
    u.pathname = (data.user ? "/panel" : "") + (ortak[2] ?? "") || "/";
    const git = NextResponse.redirect(u);
    for (const c of yanit.cookies.getAll()) git.cookies.set(c);
    return git;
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
