import { AcikKabuk } from "@/components/AcikKabuk";
import { UretimListe, uretimOzeti } from "@/components/Uretim";
import { acikUretim } from "@/lib/acik";

export const dynamic = "force-dynamic";

export default async function AcikUretim({ searchParams }: { searchParams: Promise<{ marka?: string }> }) {
  const d = await acikUretim();
  const marka = (await searchParams).marka === "harita" ? "harita" : "tarih";
  return <AcikKabuk uretim baslik="Üretim" aciklama={uretimOzeti(d)}><UretimListe d={d} marka={marka} kok="" /></AcikKabuk>;
}
