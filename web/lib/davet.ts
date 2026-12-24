import "server-only";
import { siteAdresi } from "./ayar";
import { davetImzasi, davetImzasiDogru } from "./sifre";
import { yoneticiIstemci } from "./supabase/admin";

const GECERLI_GUN = 7;

/** Platform yöneticisinin linki imzalıdır: davetli onay e-postası beklemeden şifresini belirleyip girer. */
export const davetLinki = (kod: string, imzali: boolean) => `${siteAdresi()}/davet/${kod}${imzali ? `?i=${davetImzasi(kod)}` : ""}`;

/** İmzalı, kullanılmamış ve süresi geçmemiş daveti döndürür. Hesap açma yetkisi yalnız buradan gelir. */
export async function imzaliDavet(kod: string, imza: unknown) {
  if (!davetImzasiDogru(kod, imza)) return null;
  const { data } = await yoneticiIstemci().from("davetler").select("email, rol, olusturma, calisma_alanlari(ad)").eq("kod", kod).is("kabul", null)
    .gte("olusturma", new Date(Date.now() - GECERLI_GUN * 86_400_000).toISOString()).maybeSingle();
  return data ? { email: data.email as string, alan: (data.calisma_alanlari as unknown as { ad: string } | null)?.ad ?? "" } : null;
}
