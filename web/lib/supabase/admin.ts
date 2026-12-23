import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Servis anahtarıyla çalışan istemci: RLS'yi aşar. Yalnız yetki kontrolünden SONRA kullanın. */
export function yoneticiIstemci() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
