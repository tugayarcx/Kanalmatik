import { AcikKabuk } from "@/components/AcikKabuk";
import { Konular, konuOzeti } from "@/components/Konular";
import { acikUretim } from "@/lib/acik";

export const dynamic = "force-dynamic";

export default async function AcikKonular() {
  const d = await acikUretim();
  return <AcikKabuk uretim baslik="Konular" aciklama={konuOzeti(d)}><Konular d={d} /></AcikKabuk>;
}
