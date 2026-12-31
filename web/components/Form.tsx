"use client";
import { Fragment, startTransition, useActionState, useEffect, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

type Sonuc = { hata?: string; bilgi?: string; anahtar?: string; link?: string } | undefined;

export function Gonder({ children, sinif = "dugme" }: { children: ReactNode; sinif?: string }) {
  const { pending } = useFormStatus();
  return <button className={sinif} type="submit" disabled={pending}>{pending ? "Bekleyin…" : children}</button>;
}

/** Sunucu eylemiyle çalışan form; hata/bilgi/tek seferlik anahtar ya da linki gösterir. */
/** `koru`: hata gelirse yazılanlar ve eklenen dosyalar formda kalır; yalnız başarılı olunca temizlenir. */
export function EylemFormu({ eylem, children, dugme, sinif = "yigin", ikincil, koru }: {
  eylem: (s: Sonuc, f: FormData) => Promise<Sonuc>; children?: ReactNode; dugme: string; sinif?: string; ikincil?: boolean; koru?: boolean;
}) {
  const [s, gonder, bekliyor] = useActionState(eylem, undefined), [tur, setTur] = useState(0);
  useEffect(() => { if (koru && s?.bilgi) setTur((t) => t + 1); }, [koru, s]);
  return (
    <form action={gonder} className={sinif} onSubmit={koru ? (e) => { e.preventDefault(); if (bekliyor) return; const f = new FormData(e.currentTarget); startTransition(() => gonder(f)); } : undefined}>
      <Fragment key={tur}>{children}</Fragment>
      <div>{koru && bekliyor ? <button className="dugme" type="submit" disabled>Bekleyin…</button> : <Gonder sinif={ikincil ? "dugme ikincil" : undefined}>{dugme}</Gonder>}</div>
      {s?.hata && <p className="mesaj hata" role="alert">{s.hata}</p>}
      {s?.bilgi && <p className="mesaj bilgi" role="status">{s.bilgi}</p>}
      {s?.link && <p className="kod">{s.link}</p>}
      {s?.anahtar && (
        <div className="yigin">
          <p className="mesaj bilgi">Anahtar hazır. Bu ekrandan çıkınca bir daha gösterilmez, şimdi kopyalayın.</p>
          <p className="kod">{s.anahtar}</p>
        </div>
      )}
    </form>
  );
}
