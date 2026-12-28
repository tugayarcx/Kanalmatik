import Link from "next/link";
import { headers } from "next/headers";
import { ajansEvi } from "@/lib/adres";
import { Logo } from "@/components/Logo";
import { GirisFormu } from "./GirisFormu";

const UYARI: Record<string, string> = {
  link: "Bu linkin süresi dolmuş ya da daha önce kullanılmış. Yeni bir link iste.",
  google: "Google ile giriş tamamlanamadı. Yeniden dene.",
};

export default async function GirisSayfasi({ searchParams }: { searchParams: Promise<{ sonra?: string; kayit?: string; hata?: string }> }) {
  const s = await searchParams, ajans = ajansEvi(await headers());
  return (
    <div className="orta">
      <div className="kart yigin">
        <Logo />
        <GirisFormu sonra={s.sonra || "/panel"} kayit={!!s.kayit && !ajans} kapali={ajans} google={process.env.GOOGLE_GIRIS === "1"} uyari={s.hata ? UYARI[s.hata] : undefined} />
        {!ajans && <p className="soluk kucuk"><Link href="/gizlilik">Gizlilik</Link></p>}
      </div>
    </div>
  );
}
