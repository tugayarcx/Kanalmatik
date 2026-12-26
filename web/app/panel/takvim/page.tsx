import { Takvim, TAKVIM_ACIKLAMA } from "@/components/Takvim";
import { Tazeleniyor } from "@/components/Tazeleniyor";
import { alanliOturum } from "@/lib/oturum";
import { alanDurumu } from "@/lib/durum";
import { arkadaTazele } from "@/lib/senk";

export const maxDuration = 60; // arka plandaki eşitleme için

export default async function TakvimSayfasi() {
  const { db, alan } = await alanliOturum();
  const tazeleniyor = await arkadaTazele(alan.id, 10);
  const d = await alanDurumu(db, alan.id);
  return (
    <>
    <header className="baslik"><div><h1>Takvim</h1><p className="soluk">{TAKVIM_ACIKLAMA}</p></div>{tazeleniyor && <Tazeleniyor />}</header>
    <Takvim d={d} />
    </>
  );
}
