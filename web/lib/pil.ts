// Hesap başına "pil": bugünden itibaren kesintisiz kaç gün planlı içerik var.
export type PaylasimSatiri = { hesap: string; yerel_gun: string; yerel_saat: string | null; zaman: string; durum: string; baslik: string | null; url: string | null; hata: string | null; id?: string; kaynak_id?: string; video?: string | null };

export function bugunIstanbul(simdi = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(simdi);
}
export function gunEkle(iso: string, n: number) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function pilHesapla(satirlar: PaylasimSatiri[], simdi = new Date()) {
  const bugun = bugunIstanbul(simdi);
  const dolu = new Set<string>();
  const hatalar: PaylasimSatiri[] = [];
  for (const s of satirlar) {
    if (s.durum === "failed") hatalar.push(s);
    if ((s.durum === "scheduled" || s.durum === "publishing") && new Date(s.zaman) > simdi) dolu.add(s.yerel_gun);
  }
  let g = dolu.has(bugun) ? bugun : gunEkle(bugun, 1);
  let hazir = 0;
  while (dolu.has(g)) {
    hazir++;
    g = gunEkle(g, 1);
  }
  const sirali = [...dolu].sort();
  const son = sirali.at(-1) ?? null;
  const bos: string[] = [];
  if (son) for (let x = gunEkle(bugun, 1); x < son; x = gunEkle(x, 1)) if (!dolu.has(x)) bos.push(x);
  return { hazir, son, bos, hatalar };
}
