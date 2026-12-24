import Link from "next/link";
import { EylemFormu } from "@/components/Form";
import { Logo } from "@/components/Logo";
import { imzaliDavet } from "@/lib/davet";
import { davetleKatil } from "./eylemler";

export const metadata = { referrer: "no-referrer" as const, robots: { index: false } };

export default async function Katil({ params, searchParams }: { params: Promise<{ kod: string }>; searchParams: Promise<{ i?: string }> }) {
  const [{ kod }, { i }] = await Promise.all([params, searchParams]);
  const davet = await imzaliDavet(kod, i);
  if (!davet)
    return (
      <div className="orta"><div className="kart yigin"><Logo />
        <h2>Bu davet artık geçerli değil</h2>
        <p className="soluk">Kullanılmış ya da süresi dolmuş olabilir. Seni davet eden kişiden yeni link iste.</p>
        <p className="soluk">Hesabın varsa <Link href="/giris">giriş yap</Link>.</p></div></div>
    );
  return (
    <div className="orta"><div className="kart yigin"><Logo />
      <h2>{davet.alan} ekibine katıl</h2>
      <p className="soluk"><b>{davet.email}</b> için hesap açılacak. Bir şifre belirlemen yeterli.</p>
      <EylemFormu eylem={davetleKatil} dugme="Katıl">
        <input type="hidden" name="kod" value={kod} /><input type="hidden" name="i" value={i} />
        <input type="hidden" name="email" autoComplete="username" value={davet.email} />
        <label>Adın<input type="text" name="ad" required maxLength={80} autoComplete="name" /></label>
        <label>Şifre (en az 8 karakter)<input type="password" name="sifre" required minLength={8} maxLength={72} autoComplete="new-password" /></label>
      </EylemFormu>
      <p className="soluk kucuk">Bu e-postayla hesabın varsa <Link href={`/giris?sonra=${encodeURIComponent("/davet/" + kod)}`}>giriş yapıp katıl</Link>.</p></div></div>
  );
}
