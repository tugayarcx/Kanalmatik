import "server-only";
import { z } from "zod";
import { yoneticiIstemci } from "./supabase/admin";

/** Ajans ekranı: içerik, durum ve notlar veritabanında, onay bekleyen videolar herkese kapalı depoda durur. Koda ajans bilgisi yazılmaz. */
export const KOVA = "ajans";
export const BELGELER = ["icerik", "kayit", "mudur", "kaynak"] as const;
export const ACIK_NOT = ["bekliyor", "iletildi", "ajanda", "soru"];
export const VIDEO_ID = /^[a-z0-9][a-z0-9-]{0,79}$/, SURUM = /^[0-9a-f]{16}$/;
const NOT_SUTUNLARI = "id, kutu, kutu_ad, marka, tur, metin, video, surum, durum, cevap, cevap_zamani, zaman";
const LINK_SANIYE = 12 * 3600;

/** Onay bekleyen video. Dosyası `parca` tane parçaya bölünmüş olarak durur: tek istekte en çok 4,5 MB gönderilebiliyor. */
const onaySema = z.looseObject({ id: z.string().regex(VIDEO_ID), ad: z.string().max(200), surum: z.string().regex(SURUM), parca: z.number().int().min(1).max(60), boy: z.number().int().positive(), kapakVar: z.boolean() });
export const kayitSema = z.looseObject({ zaman: z.string().nullable(), son: z.record(z.string(), z.string()), onay: z.array(onaySema).max(100) });
type Onay = z.infer<typeof onaySema>;

/** Depodaki dosya adı: <video>.<sürüm>.<parça sırası ya da "kapak">. Depo "~" gibi işaretleri kabul etmez. */
export const dosyaAdi = (x: { id: string; surum: string }, parca: number | "kapak") => `${x.id}.${x.surum}.${parca}`;
const beklenen = (x: Onay) => [...Array.from({ length: x.parca }, (_, i) => dosyaAdi(x, i)), ...(x.kapakVar ? [dosyaAdi(x, "kapak")] : [])];

export async function dosyalar() {
  const adlar: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await yoneticiIstemci().storage.from(KOVA).list("", { limit: 1000, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(error.message);
    adlar.push(...data.map((d) => d.name));
    if (data.length < 1000) return adlar;
  }
}

async function linkler(adlar: string[]) {
  if (!adlar.length) return [];
  const { data, error } = await yoneticiIstemci().storage.from(KOVA).createSignedUrls(adlar, LINK_SANIYE);
  if (error) throw new Error(error.message);
  return data.map((d) => d.signedUrl || null);
}

async function onayListesi(): Promise<Onay[]> {
  const { data, error } = await yoneticiIstemci().from("ajans_belgeler").select("veri").eq("ad", "kayit").maybeSingle();
  if (error) throw new Error(error.message);
  return kayitSema.safeParse(data?.veri).data?.onay ?? [];
}

/** Olur bekleyen video sayısı: karar verilmiş ya da düzeltmesi istenmiş sürümler sayılmaz. Menüdeki sayı için, hafif okuma. */
export async function bekleyenOnay() {
  const db = yoneticiIstemci();
  const [liste, { data, error }] = await Promise.all([onayListesi(), db.from("ajans_notlar").select("video, surum").in("tur", ["onay", "duzelt"]).in("durum", ACIK_NOT)]);
  if (error) throw new Error(error.message);
  const kararli = new Set(data.map((n) => `${n.video}|${n.surum}`));
  return liste.filter((x) => !kararli.has(`${x.id}|${x.surum}`)).length;
}

/** Ekranın verisi. `bilinen` tarayıcıdaki kaydın zamanıdır: kayıt değişmediyse yeniden gönderilmez. */
export async function ekranVerisi(tam: boolean, bilinen: string | null) {
  const db = yoneticiIstemci();
  const [{ data: belgeler, error }, { data: son, error: e2 }, { data: acik, error: e3 }] = await Promise.all([
    db.from("ajans_belgeler").select("ad, veri, guncelleme").in("ad", BELGELER.filter((b) => tam || b !== "icerik")),
    db.from("ajans_notlar").select(NOT_SUTUNLARI).order("zaman", { ascending: false }).limit(80),
    db.from("ajans_notlar").select(NOT_SUTUNLARI).in("tur", ["onay", "duzelt"]).in("durum", ACIK_NOT).order("zaman", { ascending: false }),
  ]);
  if (error || e2 || e3) throw new Error((error || e2 || e3)!.message);
  // Açık karar eski de olsa gelir: son 80 notun dışında kalırsa video yeniden onay bekliyor görünürdü.
  const gelen = new Set(son.map((n) => n.id)), notlar = [...son, ...acik.filter((n) => !gelen.has(n.id))];
  const b = Object.fromEntries(belgeler.map((x) => [x.ad, x])), kayitZamani: string | null = b.kayit?.guncelleme ?? null;
  let kayit = null;
  if (b.kayit && (tam || kayitZamani !== bilinen)) {
    const onay = kayitSema.safeParse(b.kayit.veri).data?.onay ?? [], kapakli = onay.filter((x) => x.kapakVar);
    const l = await linkler(kapakli.map((x) => dosyaAdi(x, "kapak"))), adres = new Map(kapakli.map((x, i) => [x.id, l[i]]));
    kayit = { ...b.kayit.veri, onay: onay.map((x) => ({ ...x, kapakAdresi: adres.get(x.id) ?? null })) };
  }
  return { icerik: b.icerik?.veri ?? null, kayit, kayitZamani, mudur: b.mudur?.veri ?? null, kaynak: b.kaynak?.veri ?? null, notlar };
}

/** Videonun parçalarının kısa süreli linkleri. */
export async function videoLinkleri(id: string) {
  const x = (await onayListesi()).find((o) => o.id === id);
  if (!x) return null;
  const parcalar = await linkler(Array.from({ length: x.parca }, (_, i) => dosyaAdi(x, i)));
  return parcalar.includes(null) ? null : { parcalar, surum: x.surum, boy: x.boy };
}

export const notSema = z.object({
  kutu: z.string().regex(/^[a-z0-9-]{1,40}$/), kutu_ad: z.string().trim().min(1).max(80), marka: z.string().regex(/^[a-z]{2}$/).nullish(),
  tur: z.enum(["not", "duzelt", "onay"]), metin: z.string().trim().min(1).max(1800), video: z.string().regex(VIDEO_ID).nullish(), surum: z.string().regex(SURUM).nullish(),
}).refine((n) => n.tur === "not" || (n.video && n.surum), "video ve sürüm gerekli");

/** Notu yazar. Onay yalnız o an bekleyen videonun ekranda görülen sürümüne verilebilir; sonradan istenen düzeltme önceki onayı düşürür, düzeltme açıkken aynı sürüme onay verilemez. */
export async function notYaz(n: z.infer<typeof notSema>, yazan: string) {
  const db = yoneticiIstemci();
  if (n.tur !== "not") {
    const x = (await onayListesi()).find((o) => o.id === n.video);
    if (!x || x.surum !== n.surum) return { hata: "Bu video değişti ya da listeden çıktı. Sayfayı yenileyip yeniden izle.", durum: 409 };
    const acik = db.from("ajans_notlar").select(NOT_SUTUNLARI).eq("tur", "onay").eq("video", x.id).in("durum", ACIK_NOT);
    if (n.tur === "onay") {
      const { data: duzeltme, error: hata } = await db.from("ajans_notlar").select("id").eq("tur", "duzelt").eq("video", x.id).eq("surum", x.surum).in("durum", ACIK_NOT).limit(1);
      if (hata) return { hata: hata.message, durum: 500 };
      if (duzeltme.length) return { hata: "Bu video için düzeltme istedin. Yeni sürümü gelince onaylayabilirsin.", durum: 409 };
      const { data, error } = await acik.eq("surum", x.surum).limit(1);
      if (error) return { hata: error.message, durum: 500 };
      if (data.length) return { not: data[0] };
    } else {
      const { error } = await db.from("ajans_notlar").update({ durum: "reddedildi", cevap: "Sonradan düzeltme istedin.", cevap_zamani: new Date().toISOString() }).eq("tur", "onay").eq("video", x.id).in("durum", ACIK_NOT);
      if (error) return { hata: error.message, durum: 500 };
    }
  }
  const { data, error } = await db.from("ajans_notlar").insert({ ...n, yazan }).select(NOT_SUTUNLARI).single();
  return error ? { hata: error.message, durum: 500 } : { not: data };
}

/** Ajanın okuduğu: açık notlar ve depodaki dosya adları. */
export async function ajanVerisi() {
  const [{ data: notlar, error }, dosya, { data: belgeler, error: e2 }] = await Promise.all([
    yoneticiIstemci().from("ajans_notlar").select(NOT_SUTUNLARI).in("durum", ACIK_NOT).order("zaman"),
    dosyalar(), yoneticiIstemci().from("ajans_belgeler").select("ad, guncelleme"),
  ]);
  if (error || e2) throw new Error((error || e2)!.message);
  return { notlar, dosyalar: dosya, belgeler };
}

/** Kaydı yazar; listeden çıkan videoların depodaki kopyalarını siler. Dosyası eksik video kabul edilmez. */
export async function kayitYaz(veri: z.infer<typeof kayitSema>) {
  const var_ = new Set(await dosyalar()), gerek = new Set(veri.onay.flatMap(beklenen)), eksik = [...gerek].filter((d) => !var_.has(d));
  if (eksik.length) return { hata: "Önce dosyalar gönderilmeli", eksik };
  const hata = await belgeYaz("kayit", veri);
  if (hata) return { hata };
  const fazla = [...var_].filter((d) => !gerek.has(d));
  if (fazla.length) await yoneticiIstemci().storage.from(KOVA).remove(fazla);
  return { silinen: fazla.length };
}

export async function belgeYaz(ad: (typeof BELGELER)[number], veri: object) {
  const { error } = await yoneticiIstemci().from("ajans_belgeler").upsert({ ad, veri, guncelleme: new Date().toISOString() }, { onConflict: "ad" });
  return error?.message ?? null;
}
