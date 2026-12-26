import { Acilis } from "@/components/Acilis";
import { AcikKabuk } from "@/components/AcikKabuk";
import { Bekleyenler, Pano, panoOzeti } from "@/components/Pano";
import { acikDurum } from "@/lib/acik";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // arka plandaki eşitleme için

export default async function AnaSayfa() {
  const d = await acikDurum();
  if (!d) return <Acilis />;
  const hedef = d.alan?.hedef_gun ?? 7;
  return (
    <AcikKabuk uretim={d.uretim} baslik="Hesaplar" aciklama={panoOzeti(d.hesaplar, hedef)} tazeleniyor={d.tazeleniyor}>
      <Pano hesaplar={d.hesaplar} hedef={hedef} />
      <Bekleyenler hesaplar={d.bekleyen} />
    </AcikKabuk>
  );
}
