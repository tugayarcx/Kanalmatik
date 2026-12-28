import "server-only";
import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { yoneticiIstemci } from "./supabase/admin";
import { coz, ozet } from "./sifre";
import { alanDurumu } from "./durum";
import { alaniTazele, baglantiyiSenkronizeEt, olayYaz } from "./senk";
import { relay } from "./relay";
import { bugunIstanbul } from "./pil";

export type Baglam = { anahtarId: string; calismaAlani: string; kullanici: string; yazabilir: boolean; silebilir: boolean };

/** km_… anahtarını doğrular; geçerliyse bağlamı döndürür. */
export async function anahtarDogrula(acik: string | undefined | null): Promise<Baglam | null> {
  if (!acik || !/^km_[0-9a-f]{48}$/.test(acik)) return null;
  const db = yoneticiIstemci();
  const { data } = await db.from("api_anahtarlari").select("id, calisma_alani, kullanici, yazabilir").eq("ozet", ozet(acik)).is("iptal", null).eq("ajan", false).maybeSingle();
  if (!data) return null;
  // Anahtar sahibi hâlâ çalışma alanında mı?
  const { data: uye } = await db.from("uyeler").select("rol").eq("calisma_alani", data.calisma_alani).eq("kullanici", data.kullanici).maybeSingle();
  if (!uye) return null;
  db.from("api_anahtarlari").update({ son_kullanim: new Date().toISOString() }).eq("id", data.id).then(() => {});
  return { anahtarId: data.id, calismaAlani: data.calisma_alani, kullanici: data.kullanici, yazabilir: data.yazabilir && uye.rol !== "uye", silebilir: data.yazabilir && uye.rol !== "uye" };
}

/** Üretim ajanının anahtarı: bütün alanları okur. Sahibi hâlâ platform yöneticisi olmalı. */
export async function ajanDogrula(istek: Request) {
  const acik = istek.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!/^km_[0-9a-f]{48}$/.test(acik)) return null;
  const db = yoneticiIstemci();
  const { data } = await db.from("api_anahtarlari").select("id, kullanici").eq("ozet", ozet(acik)).is("iptal", null).eq("ajan", true).maybeSingle();
  if (!data) return null;
  const { data: p } = await db.from("profiller").select("yonetici").eq("id", data.kullanici).maybeSingle();
  if (!p?.yonetici) return null;
  await db.from("api_anahtarlari").update({ son_kullanim: new Date().toISOString() }).eq("id", data.id);
  return data as { id: string; kullanici: string };
}

/** Ajan anahtarının MCP ile paylaşım planlayabildiği alanlar. Listede olmayan alana bu yoldan ne okuma ne yazma var. */
const AJAN_YAYIN_ALANLARI = ["664e790e-6d74-4810-8749-0fdc00133865"];

/** Ajan anahtarı + X-Kanalmatik-Alan: yalnız o alanda çalışır, planlar ama silemez. Anahtarın sahibi o alanda sahip ya da yönetici olmalı. */
export async function ajanAlanDogrula(istek: Request, alan: string): Promise<Baglam | null> {
  if (!AJAN_YAYIN_ALANLARI.includes(alan)) return null;
  const ajan = await ajanDogrula(istek);
  if (!ajan) return null;
  const { data: uye } = await yoneticiIstemci().from("uyeler").select("rol").eq("calisma_alani", alan).eq("kullanici", ajan.kullanici).maybeSingle();
  if (!uye || uye.rol === "uye") return null;
  return { anahtarId: ajan.id, calismaAlani: alan, kullanici: ajan.kullanici, yazabilir: true, silebilir: false };
}

const metin = (x: unknown) => ({ content: [{ type: "text" as const, text: typeof x === "string" ? x : JSON.stringify(x, null, 1) }] });
const hata = (m: string) => ({ content: [{ type: "text" as const, text: m }], isError: true });

async function relayAnahtari(b: Baglam, kanal: string) {
  const db = yoneticiIstemci();
  // Doğrudan bağlı hesaplar aynı kanal adını taşıyabilir; onların izni Relay'e gönderilmemeli.
  const { data: relaylar } = await db.from("baglantilar").select("id").eq("calisma_alani", b.calismaAlani).eq("tur", "relay");
  const { data: h } = await db.from("hesaplar").select("baglanti").eq("calisma_alani", b.calismaAlani).eq("kanal", kanal).in("baglanti", (relaylar || []).map((x) => x.id)).limit(1).maybeSingle();
  if (!h?.baglanti) throw new Error(`"${kanal}" adlı kanal bu çalışma alanında yok. hesaplari_listele ile kanal adlarına bak.`);
  const { data: bg } = await db.from("baglantilar").select("id, sifreli_anahtar").eq("id", h.baglanti).eq("calisma_alani", b.calismaAlani).maybeSingle();
  if (!bg) throw new Error("Bu kanalın Relay bağlantısı bulunamadı.");
  return { anahtar: coz(bg.sifreli_anahtar), baglantiId: bg.id };
}

export function mcpSunucusu(b: Baglam) {
  return createMcpHandler(
    (s) => {
      s.registerTool("hesaplari_listele", {
        title: "Hesapları ve pilleri listele",
        description: "Çalışma alanındaki bütün Instagram/YouTube hesaplarını, her hesapta bugünden itibaren kesintisiz kaç günlük planlı içerik olduğunu (pil), son planlı günü, aradaki boş günleri ve hatalı paylaşımları döndürür. Saatler İstanbul saati.",
        inputSchema: z.object({}),
      }, async () => {
        await alaniTazele(b.calismaAlani, 5);
        const d = await alanDurumu(yoneticiIstemci(), b.calismaAlani);
        return metin({
          calisma_alani: d.alan?.ad, hedef_gun: d.alan?.hedef_gun, bugun: d.bugun,
          hesaplar: d.hesaplar.map((h) => ({ kanal: h.kanal, dil: h.dil, platform: h.platform, hesap: h.kullanici_adi, ad: h.gorunen_ad,
            hazir_gun: h.hazir, son_planli_gun: h.son, bos_gunler: h.bos, hatalar: h.hatalar.map((x) => ({ gun: x.yerel_gun, baslik: x.baslik, hata: x.hata })) })),
          henuz_acilmamis_tiktoklar: d.bekleyen.map((h) => ({ kanal: h.kanal, dil: h.dil })),
        });
      });

      s.registerTool("takvimi_getir", {
        title: "Paylaşım takvimi",
        description: "Belirli gün aralığındaki paylaşımları (başlık, gün, saat, durum, link) hesap hesap döndürür. Durumlar: scheduled, publishing, published, failed.",
        inputSchema: z.object({
          baslangic: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("YYYY-MM-DD, varsayılan dün"),
          bitis: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("YYYY-MM-DD, varsayılan +13 gün"),
          kanal: z.string().optional(),
        }),
      }, async ({ baslangic, bitis, kanal }) => {
        await alaniTazele(b.calismaAlani, 5);
        const d = await alanDurumu(yoneticiIstemci(), b.calismaAlani);
        const bas = baslangic || d.gunler[0], son = bitis || d.gunler.at(-1)!;
        const hs = new Map(d.hesaplar.map((h) => [h.id, h]));
        return metin(d.paylasimlar.filter((p) => p.yerel_gun >= bas && p.yerel_gun <= son && hs.has(p.hesap) && (!kanal || hs.get(p.hesap)!.kanal === kanal))
          .map((p) => { const h = hs.get(p.hesap)!; return { kanal: h.kanal, dil: h.dil, platform: h.platform, gun: p.yerel_gun, saat: p.yerel_saat, baslik: p.baslik, durum: p.durum, url: p.url, hata: p.hata }; }));
      });

      s.registerTool("esitle", {
        title: "Relay'den eşitle",
        description: "Bağlı Relay hesaplarından kanal, hesap ve paylaşımları hemen yeniden çeker.",
        inputSchema: z.object({}),
      }, async () => {
        const { data } = await yoneticiIstemci().from("baglantilar").select("id, ad").eq("calisma_alani", b.calismaAlani);
        const r = await Promise.allSettled((data || []).map((x) => baglantiyiSenkronizeEt(x.id)));
        return metin(r.map((x, i) => ({ baglanti: data![i].ad, sonuc: x.status === "fulfilled" ? x.value : String((x as PromiseRejectedResult).reason?.message) })));
      });

      if (!b.yazabilir) return;

      s.registerTool("yukleme_linki_al", {
        title: "Video yükleme linki al",
        description: "Yeni paylaşım için Relay'den dropId ve yükleme linkleri alır. Videoyu kendi terminalinden şu komutla yükle: curl -sS -f -X PUT -H 'Content-Type: video/mp4' --upload-file video.mp4 '<url>'. Kapak (isteğe bağlı) 'cover-<dil>' linkine JPEG (≤2 MB, 9:16) olarak, Content-Type: image/jpeg ile. Linkler 60 dakika geçerli, her paylaşım için yeni link al.",
        inputSchema: z.object({
          kanal: z.string().describe("Relay kanal adı (hesaplari_listele'deki 'kanal')"),
          diller: z.array(z.string()).min(1).describe('Her dilin kendi videosu varsa ["tr","en"], tek video bütün dillere gidecekse ["all"]'),
          uzanti: z.enum(["mp4", "mov"]).default("mp4"),
        }),
      }, async ({ kanal, diller, uzanti }) => {
        try {
          const { anahtar } = await relayAnahtari(b, kanal);
          const r = await relay(anahtar, "/api/v1/uploads", { channel: kanal, videos: diller, ext: uzanti });
          return metin({ dropId: r.dropId, yuklemeler: r.uploads });
        } catch (e) { return hata(String((e as Error).message)); }
      });

      s.registerTool("paylasim_planla", {
        title: "Paylaşım planla (gerçek yayın)",
        description: "Yüklenmiş videoyu Relay'de belirtilen gün ve saate planlar; saati gelince Instagram Reels / YouTube Shorts'a otomatik çıkar. GERÇEK YAYINDIR: kullanıcı kanal, gün, saat ve açıklamayı onaylamadan çağırma. Aynı kanal+dil+platform için o gün zaten planlı paylaşım varsa reddeder (cift_izin=true ile aşılır, yalnız kullanıcı açıkça isterse).",
        inputSchema: z.object({
          dropId: z.string(),
          kanal: z.string(),
          baslik: z.string().max(120).describe("Yalnız ekibin gördüğü kısa ad"),
          paylasimlar: z.array(z.object({
            dil: z.string(),
            gun: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            saat: z.string().regex(/^\d{2}:\d{2}$/).describe("İstanbul saati"),
            aciklama: z.string().max(2200),
            yt_baslik: z.string().max(100).optional(),
            ilk_yorum: z.string().max(2200).optional(),
            platformlar: z.array(z.enum(["instagram", "youtube", "tiktok"])).min(1),
          })).min(1),
          cift_izin: z.boolean().default(false),
        }),
      }, async ({ dropId, kanal, baslik, paylasimlar, cift_izin }) => {
        try {
          const db = yoneticiIstemci();
          const { anahtar, baglantiId } = await relayAnahtari(b, kanal);
          await baglantiyiSenkronizeEt(baglantiId);
          if (paylasimlar.some((p) => p.gun < bugunIstanbul())) return hata("Geçmiş bir gün verilemez.");
          if (!cift_izin) {
            const { data: hs } = await db.from("hesaplar").select("id, dil, platform").eq("calisma_alani", b.calismaAlani).eq("kanal", kanal).eq("baglanti", baglantiId);
            const cakisma: string[] = [];
            for (const p of paylasimlar) for (const pl of p.platformlar) {
              const h = (hs || []).find((x) => x.dil === p.dil && x.platform === pl);
              if (!h) continue;
              const { data: var_ } = await db.from("paylasimlar").select("baslik, yerel_saat").eq("hesap", h.id).eq("yerel_gun", p.gun).in("durum", ["scheduled", "publishing", "published"]);
              for (const v of var_ || []) cakisma.push(`${p.dil} ${pl} ${p.gun} ${v.yerel_saat}: ${v.baslik}`);
            }
            if (cakisma.length) return hata("O gün zaten paylaşım var, planlanmadı:\n" + cakisma.join("\n") + "\nKullanıcı aynı güne ikinci paylaşım istiyorsa cift_izin=true ile tekrar çağır.");
          }
          const r = await relay(anahtar, "/api/v1/posts", {
            dropId, channel: kanal, title: baslik,
            posts: paylasimlar.map((p) => ({ lang: p.dil, at: `${p.gun} ${p.saat}`, caption: p.aciklama, ytTitle: p.yt_baslik, firstComment: p.ilk_yorum, platforms: p.platformlar })),
          });
          await olayYaz({ calisma_alani: b.calismaAlani, kullanici: b.kullanici, kaynak: "claude", tur: "paylasim_planlandi", detay: { kanal, baslik, dropId } });
          await baglantiyiSenkronizeEt(baglantiId).catch(() => {});
          return metin({ planlandi: r.planned, uyarilar: r.warnings });
        } catch (e) { return hata(String((e as Error).message)); }
      });

      if (!b.silebilir) return;

      s.registerTool("paylasim_sil", {
        title: "Planlı paylaşımı sil",
        description: "Bir dropId'ye ait paylaşımı bütün dilleriyle siler; yayına çıkmış kopyalar platformda kalır. Geri alınamaz: kendi az önce yanlış planladığın paylaşım dışında kullanıcıya sormadan çağırma.",
        inputSchema: z.object({ kanal: z.string(), dropId: z.string() }),
      }, async ({ kanal, dropId }) => {
        try {
          const { anahtar, baglantiId } = await relayAnahtari(b, kanal);
          await relay(anahtar, `/api/v1/posts/${encodeURIComponent(dropId)}`, undefined, "DELETE");
          await olayYaz({ calisma_alani: b.calismaAlani, kullanici: b.kullanici, kaynak: "claude", tur: "paylasim_silindi", detay: { kanal, dropId } });
          await baglantiyiSenkronizeEt(baglantiId).catch(() => {});
          return metin("Silindi.");
        } catch (e) { return hata(String((e as Error).message)); }
      });
    },
    { serverInfo: { name: "kanalmatik", version: "0.1.0" } },
  );
}
