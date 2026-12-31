import { OLUR } from "./adres";

/** Bütün sayfaların ortak menüsü. Hem panelin üst satırı hem de kendi başına duran ajans sayfası buradan okur. */
export type Baglanti = { yol: string; ad: string; sayi?: number };
/** `kapida`: ajansın onay kapısında olur bekleyen video sayısı. */
export type MenuDurumu = { admin?: boolean; uretim?: boolean; onay?: number; hazir?: number; kapida?: number };

export const AJANS = "/panel/ajans";
export const SOHBET = "/panel/sohbet";
export const ANA = "/panel/ana";

export const BUGUN = "/panel/bugun";

/** `ust`: her sayfanın üst satırı (yöneticide telefonda alttaki beş sekme). `ajans`: robotlu ajans sayfasının kendi görünümleri. */
export function menuKur({ admin, uretim, onay = 0, hazir = 0, kapida = 0 }: MenuDurumu): { ust: Baglanti[]; diger: Baglanti[]; ajans: Baglanti[] } {
  const ana = { yol: admin ? ANA : "/panel", ad: admin ? "Üretim bandı" : "Ana ekran" };
  return {
    ajans: admin ? [{ yol: AJANS, ad: "Ajans" }, { yol: AJANS + "#akis", ad: "Akış" }, { yol: AJANS + "#kaynaklar", ad: "Kaynaklar" }] : [],
    ust: admin
      ? [{ yol: BUGUN, ad: "Bugün" }, { yol: "/panel/videolar", ad: "Onay", sayi: kapida + hazir }, { yol: "/panel/hafta", ad: "Takvim" }, { yol: "/panel/izlenme", ad: "İzlenme" }, { yol: "/panel/hesaplar", ad: "Markalar" }]
      : [ana, { yol: "/panel/videolar", ad: "Videolar" }, { yol: "/panel/takvim", ad: "Takvim" }, { yol: "/panel/hesaplar", ad: "Hesaplar" }, { yol: "/panel/istekler", ad: "İstekler" }],
    diger: [
      ...(admin ? [{ yol: AJANS, ad: "Robotlu ajans" }, ana, { yol: "/panel/takvim", ad: "Marka takvimi" }, { yol: "/panel/istekler", ad: "İstekler" }, { yol: "/admin", ad: "Panel", sayi: onay }] : []),
      { yol: SOHBET, ad: "Sohbet", sayi: hazir },
      ...(uretim ? [{ yol: "/panel/uretim", ad: "Üretim" }, { yol: "/panel/konular", ad: "Konular" }, { yol: "/panel/ajan", ad: "Ajan kuralları" }] : []),
      { yol: "/panel/marka", ad: "Marka" },
      { yol: "/panel/baglantilar", ad: "Bağlantılar" },
      { yol: "/panel/ekip", ad: "Ekip" },
      { yol: "/panel/claude", ad: "Claude bağlantısı" },
      { yol: "/panel/ayarlar", ad: "Ayarlar" },
      ...(admin ? [{ yol: OLUR, ad: "Olur’u aç" }] : []),
    ],
  };
}
