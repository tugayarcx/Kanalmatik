import "server-only";
import { yoneticiIstemci } from "./supabase/admin";
import { coz } from "./sifre";
import { istanbuldan, kanallar, paylasimlar, RelayHatasi } from "./relay";

const PLATFORMLAR = ["instagram", "youtube", "tiktok"] as const;

/** Bir Relay bağlantısının kanal/hesap ve paylaşımlarını veritabanına çeker. Yetki kontrolü çağıranda. */
export async function baglantiyiSenkronizeEt(baglantiId: string) {
  const db = yoneticiIstemci();
  const { data: b, error } = await db.from("baglantilar").select("id, calisma_alani, sifreli_anahtar").eq("id", baglantiId).single();
  if (error || !b) throw new Error("Bağlantı bulunamadı");
  try {
    const anahtar = coz(b.sifreli_anahtar);
    const [kl, pl] = await Promise.all([kanallar(anahtar), paylasimlar(anahtar, 14)]);

    const hesapSatirlari = kl.flatMap((k) =>
      k.languages.flatMap((l) =>
        PLATFORMLAR.filter((p) => p !== "tiktok" || "tiktok" in l).map((p) => ({
          calisma_alani: b.calisma_alani,
          baglanti: b.id,
          kaynak_id: `${k.name}|${l.lang}|${p}`,
          kanal: k.name,
          dil: l.lang,
          platform: p,
          kullanici_adi: (l as any)[p] ?? null,
        })),
      ),
    );
    if (hesapSatirlari.length) {
      const { error: e1 } = await db.from("hesaplar").upsert(hesapSatirlari, { onConflict: "calisma_alani,kaynak_id" });
      if (e1) throw e1;
    }
    const { data: hesaplar } = await db.from("hesaplar").select("id, kaynak_id").eq("baglanti", b.id);
    const hesapId = new Map((hesaplar || []).map((h) => [h.kaynak_id, h.id]));

    const satirlar = pl.flatMap((p) =>
      p.platforms
        .map((x) => {
          const hesap = hesapId.get(`${p.channel}|${p.lang}|${x.platform}`);
          if (!hesap) return null;
          return {
            calisma_alani: b.calisma_alani,
            hesap,
            kaynak_id: `${p.dropId}|${p.lang}|${x.platform}`,
            drop_id: p.dropId,
            baslik: p.title,
            zaman: istanbuldan(p.at).toISOString(),
            yerel_gun: p.at.slice(0, 10),
            yerel_saat: p.at.slice(11, 16),
            durum: x.status,
            url: x.url ?? null,
            hata: x.error ?? null,
            guncelleme: new Date().toISOString(),
          };
        })
        .filter(Boolean),
    ) as any[];
    if (satirlar.length) {
      const { error: e2 } = await db.from("paylasimlar").upsert(satirlar, { onConflict: "calisma_alani,kaynak_id" });
      if (e2) throw e2;
    }
    // Relay'den silinmiş paylaşımları (pencere içinde) temizle
    const simdi = Date.now(), gun = 86_400_000;
    const ids = [...hesapId.values()];
    if (ids.length) {
      const { data: eski } = await db.from("paylasimlar").select("id, kaynak_id").in("hesap", ids)
        .gte("zaman", new Date(simdi - 13 * gun).toISOString()).lte("zaman", new Date(simdi + 13 * gun).toISOString());
      const canli = new Set(satirlar.map((s) => s.kaynak_id));
      const sil = (eski || []).filter((e) => !canli.has(e.kaynak_id)).map((e) => e.id);
      if (sil.length) await db.from("paylasimlar").delete().in("id", sil);
    }
    await db.from("baglantilar").update({ son_senk: new Date().toISOString(), son_hata: null }).eq("id", b.id);
    return { hesap: hesapSatirlari.length, paylasim: satirlar.length };
  } catch (e: any) {
    const mesaj = e instanceof RelayHatasi && e.durum === 401 ? "Relay anahtarı geçersiz (401). Relay'de yeni anahtar üretip burada güncelleyin." : String(e?.message || e);
    await db.from("baglantilar").update({ son_hata: mesaj.slice(0, 300) }).eq("id", b.id);
    throw new Error(mesaj);
  }
}

/** Çalışma alanındaki bütün bağlantıları, son senkron eskiyse tazeler. */
export async function alaniTazele(calismaAlani: string, enEskiDakika = 10) {
  const db = yoneticiIstemci();
  const { data } = await db.from("baglantilar").select("id, son_senk").eq("calisma_alani", calismaAlani);
  const sinir = Date.now() - enEskiDakika * 60_000;
  const eski = (data || []).filter((b) => !b.son_senk || new Date(b.son_senk).getTime() < sinir);
  await Promise.allSettled(eski.map((b) => baglantiyiSenkronizeEt(b.id)));
}

export async function olayYaz(o: { calisma_alani?: string | null; kullanici?: string | null; kaynak?: string; tur: string; detay?: object }) {
  await yoneticiIstemci().from("olaylar").insert({ kaynak: "panel", detay: {}, ...o });
}
