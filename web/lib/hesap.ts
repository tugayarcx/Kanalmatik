import type { RelayKanal } from "./relay";

const PLATFORMLAR = ["instagram", "youtube", "tiktok"] as const;

/** Relay TikTok'u bağlamaz, hesap adı yerine "elle atılır" yazar: gerçek ad gelene kadar boş sayılır. */
const tiktokAdi = (ad: string | null) => (ad?.startsWith("@") ? ad : null);

/** Relay kanallarını hesap satırlarına çevirir. */
export function hesaplaraAyir(kanallar: RelayKanal[]) {
  return kanallar.flatMap((k) =>
    k.languages.flatMap((l) =>
      PLATFORMLAR.filter((p) => p !== "tiktok" || "tiktok" in l).map((p) => ({
        kaynak_id: `${k.name}|${l.lang}|${p}`,
        kanal: k.name,
        dil: l.lang,
        platform: p,
        kullanici_adi: p === "tiktok" ? tiktokAdi(l[p] ?? null) : (l[p] ?? null),
      })),
    ),
  );
}

/** Henüz açılmamış TikTok: adı da planı da yok. Pil, özet ve uyarılara girmez; adı ya da ilk planı gelince normal hesap olur. */
export const acilmadi = (h: { platform: string; kullanici_adi: string | null; son: string | null }) =>
  h.platform === "tiktok" && !h.son && !tiktokAdi(h.kullanici_adi);
