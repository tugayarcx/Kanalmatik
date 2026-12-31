import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { OLUR } from "@/lib/adres";
import { BaglamaHatasi, bagliyorMu, dogrudanMi, koduCevir } from "@/lib/dogrudan";
import { alanliOturum } from "@/lib/oturum";
import { dogrudanKaydet } from "@/lib/senk";

export const maxDuration = 60;

/** Instagram ve Google izin sayfasından dönüş. Çerezdeki durum, isteği bu tarayıcının başlattığını gösterir. */
export async function GET(istek: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params, q = istek.nextUrl.searchParams, cerez = await cookies();
  const git = (sonuc: string) => NextResponse.redirect(`${OLUR}/panel/baglantilar?sonuc=${sonuc}`);
  if (!dogrudanMi(platform)) return git("hata");
  const ad = "bagla_" + platform, [durum, alanId, dil] = (cerez.get(ad)?.value ?? "").split("|");
  cerez.delete({ name: ad, path: "/panel/baglantilar" });
  const gelen = Buffer.from(q.get("state") ?? ""), beklenen = Buffer.from(durum);
  if (!durum || gelen.length !== beklenen.length || !timingSafeEqual(gelen, beklenen)) return git("sure");
  if (q.get("error")) return git(q.get("error") === "access_denied" ? "iptal" : "hata");
  const kod = q.get("code");
  if (!kod) return git("hata");

  const o = await alanliOturum(alanId).catch((e) => { if (e?.digest) throw e; return null; }); // digest: Next'in girişe yönlendirmesi
  if (!o?.yonetebilir || !bagliyorMu(platform, o.kullanici.email)) return git("yetki");
  try {
    for (const h of await koduCevir(platform, kod)) await dogrudanKaydet(platform, h, { alan: o.alan, dil, kullanici: o.kullanici.id });
  } catch (e) {
    if (e instanceof BaglamaHatasi) return git(e.kod);
    console.error("hesap bağlanamadı", platform, (e as Error).message);
    return git("hata");
  }
  cerez.set("ca", o.alan.id, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 31536000 });
  return git("tamam");
}
