import Link from "next/link";
import type { ReactNode } from "react";
import { Kabuk } from "./Kabuk";
import { Tazeleniyor } from "./Tazeleniyor";

/** Girişsiz sayfaların iskeleti: yalnız görüntüleme, değiştiren hiçbir düğme yok. */
export function AcikKabuk({ baslik, aciklama, tazeleniyor, uretim, children }: { baslik?: string; aciklama?: string; tazeleniyor?: boolean; uretim?: boolean; children: ReactNode }) {
  return (
    <Kabuk acik uretim={uretim} alt={<Link className="soluk kucuk" href="/giris">Yönetici girişi</Link>}>
      <meta name="robots" content="noindex" />
      {baslik && <header className="baslik"><div><h1>{baslik}</h1><p className="soluk">{aciklama}</p></div>{tazeleniyor && <Tazeleniyor />}</header>}
      {children}
    </Kabuk>
  );
}
