// Sohbet ekranının sunucu ile tarayıcı arasında paylaşılan tipleri.
export type HesapSatiri = { id: string; ad: string; gun: number; hedef: number; hata: number };
export type HaftaHucresi = { ad: string; saat: string | null; hata: boolean; kapak: string | null; kart: string | null };
export type HaftaGunu = { iso: string; no: number; ad: string; hucre: (HaftaHucresi | null)[] };

/** hazir: üretilmiş istek, bekliyor: onaylanacak istek, video: planlı video, taslak: Claude'un yazdığı, henüz kaydedilmemiş istek. */
export type Kart = {
  id: string; tur: "hazir" | "bekliyor" | "video" | "taslak"; alan: string; ad: string; alt: string; metin: string | null;
  video: string | null; kapak: string | null; link?: string | null; not?: string; kredi?: number; duzeltilir: boolean;
  taslak?: { diller: string[]; gun: string | null; kanca: string };
};
export type SohbetVerisi = {
  selam: string; bugun: string; hesaplar: HesapSatiri[]; hafta: HaftaGunu[]; videolar: Kart[]; kararlar: Kart[];
  alanlar: { id: string; ad: string }[]; yonetici: boolean; claude: boolean; tazeleniyor: boolean;
};
export type SohbetCevabi = { hata: string } | { metin: string; goster?: "hesaplar" | "hafta"; kart?: Kart };
