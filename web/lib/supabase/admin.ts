import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdres, supabaseGizliAnahtar } from "../ayar";

/** Servis anahtarıyla çalışan istemci: RLS'yi aşar. Yalnız yetki kontrolünden SONRA kullanın. */
export function yoneticiIstemci() {
  return createClient(supabaseAdres(), supabaseGizliAnahtar(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
