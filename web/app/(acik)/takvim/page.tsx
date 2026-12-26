import { redirect } from "next/navigation";
import { AcikKabuk } from "@/components/AcikKabuk";
import { Takvim, TAKVIM_ACIKLAMA } from "@/components/Takvim";
import { acikDurum } from "@/lib/acik";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // arka plandaki eşitleme için

export default async function AcikTakvim() {
  const d = await acikDurum();
  if (!d) redirect("/");
  return <AcikKabuk uretim={d.uretim} baslik="Takvim" aciklama={TAKVIM_ACIKLAMA} tazeleniyor={d.tazeleniyor}><Takvim d={d} /></AcikKabuk>;
}
