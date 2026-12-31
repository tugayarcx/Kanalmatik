"use client";
import { usePathname } from "next/navigation";
import { alanSec } from "@/app/panel/eylemler";

/** Alana bağlı sayfaların üstündeki marka seçimi. Sohbet ve Yönetim bütün alanları birlikte gösterir, orada yoktur. */
export function AlanSec({ alanlar, secili }: { alanlar: { id: string; ad: string }[]; secili?: string }) {
  const yol = usePathname();
  if (alanlar.length < 2 || ["/panel", "/panel/ana", "/panel/videolar", "/panel/bugun", "/panel/hafta", "/panel/izlenme", "/panel/sohbet", "/panel/baslangic", "/admin"].includes(yol)) return null;
  return (
    <form action={alanSec} className="alan-sec" aria-label="Çalışma alanı">
      {alanlar.map((a) => <button key={a.id} name="id" value={a.id} aria-pressed={a.id === secili}>{a.ad}</button>)}
    </form>
  );
}
