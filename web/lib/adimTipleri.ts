// Bir videonun üretim adımları: kimin neyi kararlaştırdığı, neyi denetlediği, neyi düzelttiği. Sunucu ile tarayıcı paylaşır.
export const ADIM_TURLERI = ["karar", "ekleme", "kontrol", "duzeltme"] as const;
export type AdimTuru = (typeof ADIM_TURLERI)[number];
export const ADIM_ADI: Record<AdimTuru, string> = { karar: "Karar", ekleme: "Eklendi", kontrol: "Kontrol", duzeltme: "Düzeltme" };
/** `asama`: adımın yapıldığı durak, 1 (Fikir) ile 6 (Yayın) arası. `zaman`: ekranda yazan saat. */
export type Adim = { asama: number; tur: AdimTuru; metin: string; zaman?: string };
