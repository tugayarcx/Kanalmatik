// Ana ekran ve Videolar sayfasının sunucu ile tarayıcı arasında paylaşılan tipleri.
import type { Adim } from "./adimTipleri";

export type OlurVideo = {
  id: string; ad: string; marka: string; dil: string; yer: string; kapak: string | null; zaman?: string;
  /** Doğrudan açılan video dosyası; `link` ise videonun başka bir sayfadaki adresi. */
  video: string | null; link: string | null;
  durum: "bekliyor" | "verildi" | "duzeltmede" | "sirada" | "yayinda" | "sorun";
  /** Oluru verilmiş video, kişinin doğrudan bağlı hesaplarına planlanabilir. Yalnız alanın yöneticisine gelir. */
  planla?: { alan: string; gun: string; hesaplar: { id: string; platform: string; ad: string }[] };
  /** Sitenin planladığı paylaşımlar: sırada bekleyenler ve çıkamayanlar. */
  plan?: { alan: string; bekleyen: string[]; cikmayan: string[] };
  /** Çıkamadıysa nedeni. */
  neden?: string;
  /** İstenen düzeltme. Video "duzeltmede" ise yeni sürümü bekleniyor, "bekliyor" ise yeni sürümü geldi. */
  istenen?: string;
  /** Nasıl yapıldığı: kayıtlı üretim adımları. */
  adimlar?: Adim[];
  /** Yalnız karar verebilene gelir. "uye": marka yöneticisi, kendi videosuna olur verir ya da düzeltme ister. "is": markanın isteği, "ajans": ajansın onay kapısındaki video ve sürümü. */
  karar?: { tur: "is" } | { tur: "uye" } | { tur: "ajans"; surum: string; m: string };
};
export type GunSatiri = { id: string; ad: string; gun: number };
export const DURUM_ADI: Record<OlurVideo["durum"], string> = { bekliyor: "Olur bekliyor", verildi: "Olur verildi", duzeltmede: "Düzeltmede", sirada: "Sırada", yayinda: "Yayında", sorun: "Çıkamadı" };
