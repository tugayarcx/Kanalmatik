import { notFound } from "next/navigation";
import { AcikKabuk } from "@/components/AcikKabuk";
import { VideoDetay } from "@/components/Uretim";
import { acikUretim } from "@/lib/acik";

export const dynamic = "force-dynamic";

export default async function AcikVideo({ params }: { params: Promise<{ id: string }> }) {
  const [d, { id }] = await Promise.all([acikUretim(), params]);
  const v = d.videolar.find((x) => x.id === id);
  if (!v) notFound();
  return <AcikKabuk uretim><VideoDetay v={v} d={d} kok="" /></AcikKabuk>;
}
