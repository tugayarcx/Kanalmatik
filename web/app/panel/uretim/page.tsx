import { UretimListe, uretimOzeti } from "@/components/Uretim";
import { uretimOturumu } from "@/lib/oturum";

export default async function Uretim({ searchParams }: { searchParams: Promise<{ marka?: string }> }) {
  const { d } = await uretimOturumu();
  const marka = (await searchParams).marka === "harita" ? "harita" : "tarih";
  return (
    <>
      <header className="baslik"><div><h1>Üretim</h1><p className="soluk">{uretimOzeti(d)} Videoya bas: önizle, revize iste.</p></div></header>
      <UretimListe d={d} marka={marka} kok="/panel" />
    </>
  );
}
