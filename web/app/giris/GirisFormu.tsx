"use client";
import { useActionState, useState } from "react";
import { girisYap, kayitOl, sihirliLink } from "./eylemler";
import { Gonder } from "@/components/Form";

type Kip = "giris" | "kayit" | "link";
export function GirisFormu({ sonra, kayit }: { sonra: string; kayit: boolean }) {
  const [kip, setKip] = useState<Kip>(kayit ? "kayit" : "giris");
  const [s1, g1] = useActionState(girisYap, undefined);
  const [s2, g2] = useActionState(kayitOl, undefined);
  const [s3, g3] = useActionState(sihirliLink, undefined);
  const s = (kip === "giris" ? s1 : kip === "kayit" ? s2 : s3) as { hata?: string; bilgi?: string } | undefined;
  return (
    <div className="yigin">
      <div className="sekme" role="group">
        {([["giris", "Giriş"], ["kayit", "Kayıt ol"], ["link", "E-posta linki"]] as const).map(([k, ad]) => (
          <button key={k} type="button" aria-pressed={kip === k} onClick={() => setKip(k)}>{ad}</button>
        ))}
      </div>
      <form action={kip === "giris" ? g1 : kip === "kayit" ? g2 : g3} className="yigin">
        <input type="hidden" name="sonra" value={sonra} />
        {kip === "kayit" && <label>Adınız<input type="text" name="ad" autoComplete="name" /></label>}
        <label>E-posta<input type="email" name="email" required autoComplete="email" /></label>
        {kip !== "link" && <label>Şifre<input type="password" name="sifre" required minLength={kip === "kayit" ? 8 : undefined} autoComplete={kip === "kayit" ? "new-password" : "current-password"} /></label>}
        <Gonder>{kip === "giris" ? "Giriş yap" : kip === "kayit" ? "Hesap oluştur" : "Link gönder"}</Gonder>
        {s?.hata && <p className="mesaj hata" role="alert">{s.hata}</p>}
        {s?.bilgi && <p className="mesaj bilgi" role="status">{s.bilgi}</p>}
      </form>
    </div>
  );
}
