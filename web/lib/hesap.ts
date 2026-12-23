import type { RelayKanal } from "./relay";

const PLATFORMLAR = ["instagram", "youtube", "tiktok"] as const;

/** Relay kanallarını hesap satırlarına çevirir. Relay TikTok'u bağlamaz, yerine "elle atılır" yazar; gerçek hesap adı yoksa TikTok atlanır. */
export function hesaplaraAyir(kanallar: RelayKanal[]) {
  return kanallar.flatMap((k) =>
    k.languages.flatMap((l) =>
      PLATFORMLAR.map((p) => ({ platform: p, ad: l[p] ?? null }))
        .filter((x) => x.platform !== "tiktok" || x.ad?.startsWith("@"))
        .map((x) => ({ kaynak_id: `${k.name}|${l.lang}|${x.platform}`, kanal: k.name, dil: l.lang, platform: x.platform, kullanici_adi: x.ad })),
    ),
  );
}
