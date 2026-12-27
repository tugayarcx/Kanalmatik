import { redirect } from "next/navigation";
import { EylemFormu } from "@/components/Form";
import { Logo } from "@/components/Logo";
import { sunucuIstemci } from "@/lib/supabase/server";
import { sifreYenile } from "./eylemler";

export const metadata = { robots: { index: false } };

export default async function SifreSayfasi() {
  const { data } = await (await sunucuIstemci()).auth.getUser();
  if (!data.user) redirect("/giris");
  return (
    <div className="orta"><div className="kart yigin"><Logo />
      <h2>Yeni şifreni belirle</h2>
      <p className="soluk"><b>{data.user.email}</b> hesabı için.</p>
      <EylemFormu eylem={sifreYenile} dugme="Şifreyi kaydet">
        <input type="hidden" name="email" autoComplete="username" value={data.user.email ?? ""} />
        <label>Yeni şifre (en az 8 karakter)<input type="password" name="sifre" required minLength={8} maxLength={72} autoComplete="new-password" /></label>
      </EylemFormu></div></div>
  );
}
