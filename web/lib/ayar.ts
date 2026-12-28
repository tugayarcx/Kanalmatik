import { OLUR } from "./adres";

// Ortam değişkenleri tek yerde. Vercel'in Supabase eklentisi yeni adları (PUBLISHABLE/SECRET),
// elle kurulum eski adları (ANON/SERVICE_ROLE) kullanabilir; ikisi de geçerli.
export const supabaseAdres = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;
export const supabaseAcikAnahtar = () => (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!;
export const supabaseGizliAnahtar = () => (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)!;

/** Üyelerin gördüğü adres (davet ve giriş linkleri, Claude bağlantı adresi). Yalnız sunucuda. */
export function siteAdresi() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return OLUR;
  return "http://localhost:3000";
}
