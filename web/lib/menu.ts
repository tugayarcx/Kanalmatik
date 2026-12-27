/** Bütün sayfaların ortak menüsü. Hem panelin üst satırı hem de kendi başına duran ajans sayfası buradan okur. */
export type Baglanti = { yol: string; ad: string; sayi?: number };
export type MenuDurumu = { admin?: boolean; uretim?: boolean; onay?: number; hazir?: number };

export const AJANS = "/panel/ajans";
export const SOHBET = "/panel/sohbet";

export function menuKur({ admin, uretim, onay = 0, hazir = 0 }: MenuDurumu): { ust: Baglanti[]; diger: Baglanti[] } {
  const sohbet = { yol: admin ? SOHBET : "/panel", ad: "Sohbet", sayi: hazir };
  return {
    ust: [
      ...(admin ? [{ yol: AJANS, ad: "Ajans" }, { yol: AJANS + "#akis", ad: "Akış" }, { yol: AJANS + "#kaynaklar", ad: "Kaynaklar" }] : [sohbet]),
      { yol: "/panel/hesaplar", ad: "Hesaplar" },
      { yol: "/panel/takvim", ad: "Takvim" },
      ...(uretim ? [{ yol: "/panel/uretim", ad: "Üretim" }] : []),
      { yol: "/panel/istekler", ad: "İstekler" },
    ],
    diger: [
      ...(admin ? [sohbet, { yol: "/admin", ad: "Yönetim", sayi: onay }] : []),
      ...(uretim ? [{ yol: "/panel/konular", ad: "Konular" }, { yol: "/panel/ajan", ad: "Ajan kuralları" }] : []),
      { yol: "/panel/marka", ad: "Marka" },
      { yol: "/panel/baglantilar", ad: "Bağlantılar" },
      { yol: "/panel/ekip", ad: "Ekip" },
      { yol: "/panel/claude", ad: "Claude bağlantısı" },
      { yol: "/panel/ayarlar", ad: "Ayarlar" },
    ],
  };
}

/** Girişsiz ziyaretçinin gördüğü sayfalar. */
export const acikMenu = (uretim?: boolean): Baglanti[] => [
  { yol: "/", ad: "Hesaplar" }, { yol: "/takvim", ad: "Takvim" },
  ...(uretim ? [{ yol: "/uretim", ad: "Üretim" }, { yol: "/konular", ad: "Konular" }] : []),
];
