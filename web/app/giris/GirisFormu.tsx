"use client";
import { useActionState, useState } from "react";
import { girisYap, googleIleGir, kayitOl, sifremiUnuttum, sihirliLink } from "./eylemler";
import { Gonder } from "@/components/Form";

type Kip = "giris" | "kayit" | "link" | "unuttum";
export function GirisFormu({ sonra, kayit, kapali, google, uyari }: { sonra: string; kayit: boolean; /** Kayda kapalı adres: ajans. */ kapali?: boolean; google: boolean; uyari?: string }) {
  const [kip, setKip] = useState<Kip>(kayit ? "kayit" : "giris");
  const [s1, g1] = useActionState(girisYap, undefined);
  const [s2, g2] = useActionState(kayitOl, undefined);
  const [s3, g3] = useActionState(sihirliLink, undefined);
  const [s4, g4] = useActionState(sifremiUnuttum, undefined);
  const sifreli = kip === "giris" || kip === "kayit";
  const s = { giris: s1, kayit: s2, link: s3, unuttum: s4 }[kip] as { hata?: string; bilgi?: string } | undefined;
  return (
    <div className="yigin">
      <div className="sekme" role="group">
        {([["giris", "Giriş"], ["kayit", "Kayıt ol"], ["link", "E-posta linki"]] as const).filter(([k]) => !kapali || k !== "kayit").map(([k, ad]) => (
          <button key={k} type="button" aria-pressed={kip === k} onClick={() => setKip(k)}>{ad}</button>
        ))}
      </div>
      {google && sifreli && (
        <form action={googleIleGir}>
          <input type="hidden" name="sonra" value={sonra} />
          <Gonder sinif="dugme ikincil">Google ile gir</Gonder>
        </form>
      )}
      <form action={{ giris: g1, kayit: g2, link: g3, unuttum: g4 }[kip]} className="yigin">
        <input type="hidden" name="sonra" value={sonra} />
        {kip === "kayit" && <label>Adınız<input type="text" name="ad" autoComplete="name" /></label>}
        <label>E-posta<input type="email" name="email" required autoComplete="email" /></label>
        {sifreli && <label>Şifre<input type="password" name="sifre" required minLength={kip === "kayit" ? 8 : undefined} autoComplete={kip === "kayit" ? "new-password" : "current-password"} /></label>}
        <Gonder>{{ giris: "Giriş yap", kayit: "Hesap oluştur", link: "Link gönder", unuttum: "Şifre yenileme linki gönder" }[kip]}</Gonder>
        {kip === "giris" && <button type="button" className="yazi-dugme" onClick={() => setKip("unuttum")}>Şifremi unuttum</button>}
        {uyari && !s && <p className="mesaj hata" role="alert">{uyari}</p>}
        {s?.hata && <p className="mesaj hata" role="alert">{s.hata}</p>}
        {s?.bilgi && <p className="mesaj bilgi" role="status">{s.bilgi}</p>}
      </form>
    </div>
  );
}
