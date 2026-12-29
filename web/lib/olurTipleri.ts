// Ana ekran ve Videolar sayfasının sunucu ile tarayıcı arasında paylaşılan tipleri.
export type OlurVideo = {
  id: string; ad: string; marka: string; dil: string; yer: string; kapak: string | null; zaman?: string;
  /** Doğrudan açılan video dosyası; `link` ise videonun başka bir sayfadaki adresi. */
  video: string | null; link: string | null;
  durum: "bekliyor" | "verildi" | "duzeltmede" | "sirada" | "yayinda" | "sorun";
  /** Yalnız karar verebilene gelir. "is": markanın isteği, "ajans": ajansın onay kapısındaki video ve sürümü. */
  karar?: { tur: "is" } | { tur: "ajans"; surum: string; m: string };
};
export type GunSatiri = { id: string; ad: string; gun: number };
export const DURUM_ADI: Record<OlurVideo["durum"], string> = { bekliyor: "Olur bekliyor", verildi: "Olur verildi", duzeltmede: "Düzeltme istedin", sirada: "Sırada", yayinda: "Yayında", sorun: "Çıkamadı" };
