import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseAcikAnahtar, supabaseAdres } from "../ayar";

/** Oturumdaki kullanıcı adına çalışan istemci (RLS geçerli). */
export async function sunucuIstemci() {
  const cerez = await cookies();
  return createServerClient(supabaseAdres(), supabaseAcikAnahtar(), {
    cookies: {
      getAll: () => cerez.getAll(),
      setAll: (liste) => {
        try {
          for (const { name, value, options } of liste) cerez.set(name, value, options);
        } catch {
          /* Server Component içinde çerez yazılamaz; proxy tazeler. */
        }
      },
    },
  });
}
