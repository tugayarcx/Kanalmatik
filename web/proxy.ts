import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAcikAnahtar, supabaseAdres } from "@/lib/ayar";

// Her istekte Supabase oturumunu tazeler; giriş yapmamış kullanıcıyı panelden girişe yollar.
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
  if (!data.user && (yol.startsWith("/panel") || yol.startsWith("/admin"))) {
    const u = istek.nextUrl.clone();
    u.pathname = "/giris";
    u.searchParams.set("sonra", yol);
    return NextResponse.redirect(u);
  }
  return yanit;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/|favicon.ico|.*\\.(?:png|jpg|svg|webmanifest)$).*)"],
};
