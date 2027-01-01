import "server-only";
import { z } from "zod";
import { EN_COK_FOTO, EN_COK_LINK, EN_COK_METIN, FOTO_BAYT, linkDuzelt } from "./ekSinir";
import { yoneticiIstemci } from "./supabase/admin";

/** Video isteğinin ekleri: ürün fotoğrafları (kapalı depodaki yolları), benzeri istenen örnek linkler ve kişinin hazır metni. */
const KOVA = "istek-ekleri", LINK_SANIYE = 6 * 3600;
const ekSema = z.object({ foto: z.array(z.string()).catch([]).default([]), linkler: z.array(z.string()).catch([]).default([]), metin: z.string().catch("").default("") });
export type Ekler = z.infer<typeof ekSema>;
export const ekOku = (x: unknown): Ekler => ekSema.catch({ foto: [], linkler: [], metin: "" }).parse(x ?? {});

type Gelen = { prompt: string; foto: File[]; linkler: string[]; metin: string };
/** Formdaki istek metni ve ekler. Örnek link ya da hazır metin varsa ayrıca yazı yazmak gerekmez. */
export async function istekIcerigi(f: FormData): Promise<Gelen | { hata: string }> {
  const metin = String(f.get("metin") || "").trim(), foto = f.getAll("foto").filter((x): x is File => x instanceof File && x.size > 0);
  const ham = f.getAll("link").map((x) => String(x).trim()).filter(Boolean), linkler = [...new Set(ham.map(linkDuzelt))];
  if (linkler.includes(null)) return { hata: "Örnek linklerden biri açılacak gibi değil. Adresi tarayıcıdan kopyalayıp yapıştır." };
  if (linkler.length > EN_COK_LINK) return { hata: `En çok ${EN_COK_LINK} örnek link eklenebilir.` };
  if (metin.length > EN_COK_METIN) return { hata: `Hazır metin en çok ${EN_COK_METIN.toLocaleString("tr-TR")} harf olabilir.` };
  if (foto.length > EN_COK_FOTO) return { hata: `En çok ${EN_COK_FOTO} fotoğraf eklenebilir.` };
  for (const x of foto) {
    const b = new Uint8Array(await x.slice(0, 3).arrayBuffer());
    if (x.size > FOTO_BAYT || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return { hata: "Fotoğraflardan biri okunamadı. Sayfayı yenileyip yeniden ekle." };
  }
  const prompt = String(f.get("prompt") || "").trim().slice(0, 6000) || (metin ? "Ekteki hazır metne göre." : linkler.length ? "Ekteki örneğe benzer bir video." : "");
  return prompt ? { prompt, foto, linkler: linkler as string[], metin } : { hata: "Ne anlatacağını yaz ya da örnek link veya hazır metin ekle." };
}

/** Fotoğrafları kapalı depoya koyar, ekleri isteğe yazar. Olmazsa yüklenenleri geri alır ve hata fırlatır. */
export async function ekleriYaz(alan: string, is: string, g: Gelen) {
  if (!g.foto.length && !g.linkler.length && !g.metin) return;
  const db = yoneticiIstemci(), yollar = g.foto.map((_, i) => `${alan}/${is}/${i + 1}.jpg`);
  try {
    for (const s of await Promise.all(g.foto.map(async (x, i) => db.storage.from(KOVA).upload(yollar[i], await x.arrayBuffer(), { contentType: "image/jpeg" })))) if (s.error) throw s.error;
    const { error } = await db.from("isler").update({ ekler: { foto: yollar, linkler: g.linkler, metin: g.metin } satisfies Ekler }).eq("id", is);
    if (error) throw error;
  } catch (e) { await fotoSil(yollar); throw e; }
}

export async function fotoSil(yollar: string[]) {
  if (!yollar.length) return;
  const { error } = await yoneticiIstemci().storage.from(KOVA).remove(yollar);
  if (error) console.error("istek fotoğrafı silinemedi", error.message);
}

/** Fotoğrafların 6 saat açık kalan linkleri, yoluna göre. Yalnız yetki kontrolünden sonra çağırın. */
export async function fotoLinkleri(yollar: string[]) {
  if (!yollar.length) return new Map<string, string>();
  const { data, error } = await yoneticiIstemci().storage.from(KOVA).createSignedUrls(yollar, LINK_SANIYE);
  if (error) throw new Error(error.message);
  return new Map(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
}

/** Eklerin düz yazısı: fotoğrafı gösteremeyen ekranlar için. */
export const ekYazisi = (e: Ekler) => [e.foto.length && `Ekte ${e.foto.length} fotoğraf var, İstekler sayfasında görünür.`, e.linkler.length && `Örnekler:\n${e.linkler.join("\n")}`, e.metin && `Hazır metin:\n${e.metin}`].filter(Boolean).map((x) => "\n\n" + x).join("");
