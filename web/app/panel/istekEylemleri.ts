"use server";
import { revalidatePath } from "next/cache";
import { DILLER, DUZELTME_SUTUNLARI, duzeltmeIstegi, EN_COK_BEKLEYEN, GUNLUK_DUZELTME, HAK_BITTI, kalanHak, markaSema } from "@/lib/istek";
import { ekleriYaz, ekOku, fotoSil, istekIcerigi } from "@/lib/ekler";
import { alanliOturum, oturum } from "@/lib/oturum";
import { bugunIstanbul } from "@/lib/pil";
import { olayYaz } from "@/lib/senk";
import { yoneticiIstemci } from "@/lib/supabase/admin";

type Sonuc = { hata?: string; bilgi?: string } | undefined;

const sinirOku = (f: FormData) => { const n = Number(f.get("sinir")); return Number.isInteger(n) && n >= 0 && n <= 1000 ? n : null; };
const onay = (kullanici: string, kredi_sinir: number) => ({ durum: "onaylandi", kredi_sinir, onaylayan: kullanici, onay_zamani: new Date().toISOString(), guncelleme: new Date().toISOString() });
const tazele = () => { revalidatePath("/panel", "layout"); revalidatePath("/admin"); };

/** Kişinin bu video için bugün (İstanbul günü) istediği düzeltme sayısı. */
async function bugunkuDuzeltme(kullanici: string, is: string) {
  const { count, error } = await yoneticiIstemci().from("olaylar").select("id", { count: "exact", head: true }).eq("tur", "duzeltme_istendi").eq("kullanici", kullanici).gte("zaman", `${bugunIstanbul()}T00:00:00+03:00`).eq("detay->>id", is);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/** Krediyi harcatan kararlar: yalnız platform yöneticisi. */
async function onayci() {
  const o = await oturum();
  if (!o.profil?.yonetici) throw new Error("Bunu yalnız platform yöneticisi yapabilir.");
  return o;
}

export async function istekEkle(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { db, alan, kullanici, profil } = await alanliOturum(f.get("alan") as string | null);
  const baslik = String(f.get("baslik") || "").trim().slice(0, 120);
  const diller = f.getAll("dil").map(String).filter((d) => d in DILLER), gun = String(f.get("gun") || "");
  if (!baslik) return { hata: "Videonun adını yaz." };
  if (!diller.length) return { hata: "En az bir dil seç." };
  const icerik = await istekIcerigi(f);
  if ("hata" in icerik) return icerik;
  const sinir = profil?.yonetici ? sinirOku(f) : null;
  if (profil?.yonetici && sinir == null) return { hata: "Kredi sınırı 0 ile 1000 arasında olmalı." };
  if (!profil?.yonetici && !await kalanHak(kullanici.id)) return { hata: HAK_BITTI };
  // Çizimle hazırlanan video görüntü kredisi harcamaz, onay beklemez. Gerçekçi görüntü (Higgsfield) platform yöneticisinin onayını bekler.
  const kendiliginden = !profil?.yonetici && f.get("goruntu") === "cizim", onayli = kendiliginden ? 0 : sinir;
  const { count } = await db.from("isler").select("id", { count: "exact", head: true }).eq("calisma_alani", alan.id).eq("durum", "bekliyor");
  if ((count ?? 0) >= EN_COK_BEKLEYEN) return { hata: `Onay bekleyen ${EN_COK_BEKLEYEN} istek var. Önce onların sonuçlanması gerekiyor.` };
  const { data, error } = await db.from("isler")
    .insert({ calisma_alani: alan.id, baslik, prompt: icerik.prompt, diller, istenen_gun: /^\d{4}-\d{2}-\d{2}$/.test(gun) ? gun : null, yazan: kullanici.id }).select("id").single();
  if (error) return { hata: error.message };
  // Ekler onaydan önce yazılır: ajan isteği eksik görmesin. Yazılamazsa istek hiç kalmaz, haktan düşmez.
  try { await ekleriYaz(alan.id, data.id, icerik); } catch (e) {
    console.error("istek ekleri yazılamadı", e);
    await yoneticiIstemci().from("isler").delete().eq("id", data.id);
    return { hata: "Eklerin yüklenemedi, istek gönderilmedi. Yeniden dene." };
  }
  if (onayli != null) {
    const { error: e } = await yoneticiIstemci().from("isler").update({ ...onay(kullanici.id, onayli), ...(kendiliginden && { onaylayan: null }) }).eq("id", data.id);
    if (e) return { hata: kendiliginden ? "İstek kaydedildi ama sıraya giremedi. Onaya düştü." : "İstek kaydedildi ama onaylanamadı. Aşağıdan onayla." };
  }
  await olayYaz({ calisma_alani: alan.id, kullanici: kullanici.id, tur: "video_istendi", detay: { baslik, onayli: onayli != null } });
  tazele();
  return { bilgi: onayli != null ? "Üretim sırasına eklendi." : "Onaya gönderildi." };
}

async function sonuclandir(f: FormData, alanlar: object, tur: string) {
  const { kullanici } = await onayci(), id = String(f.get("id"));
  const { data, error } = await yoneticiIstemci().from("isler").update(alanlar).eq("id", id).eq("durum", "bekliyor").select("calisma_alani, baslik").maybeSingle();
  if (error) throw new Error(error.message);
  if (data) await olayYaz({ calisma_alani: data.calisma_alani, kullanici: kullanici.id, tur, detay: { id, baslik: data.baslik } });
  tazele();
}

export async function istekOnayla(f: FormData) {
  const { kullanici } = await onayci(), sinir = sinirOku(f);
  if (sinir == null) throw new Error("Kredi sınırı 0 ile 1000 arasında olmalı.");
  await sonuclandir(f, onay(kullanici.id, sinir), "istek_onaylandi");
}

export async function istekReddet(f: FormData) {
  const { data } = await yoneticiIstemci().from("isler").select(DUZELTME_SUTUNLARI).eq("id", String(f.get("id"))).maybeSingle();
  // Üyenin istediği düzeltme reddedilirse video kaybolmaz, son hâliyle yeniden karar bekler.
  const geri = data && duzeltmeIstegi(data);
  await sonuclandir(f, { ...(geri ? { durum: "hazir", duzeltme: null } : { durum: "reddedildi" }), guncelleme: new Date().toISOString() }, geri ? "duzeltme_reddedildi" : "istek_reddedildi");
}

/** Hazır video: yayına onay ver ya da düzeltme iste. Ajan ikisini de /api/ajan'dan okur. */
export async function hazirKarar(id: string, duzeltme: string | null): Promise<Sonuc> {
  const { kullanici } = await onayci(), not = duzeltme?.trim().slice(0, 600);
  if (duzeltme != null && !not) return { hata: "Ne değişeceğini yaz." };
  const simdi = new Date().toISOString();
  const { data, error } = await yoneticiIstemci().from("isler").update({ ...(not ? { duzeltme: not, yayin_onayi: null } : { yayin_onayi: simdi, duzeltme: null }), guncelleme: simdi })
    .eq("id", id).eq("durum", "hazir").select("calisma_alani, baslik").maybeSingle();
  if (error) return { hata: error.message };
  if (!data) return { hata: "Bu video artık karar beklemiyor." };
  await olayYaz({ calisma_alani: data.calisma_alani, kullanici: kullanici.id, tur: not ? "duzeltme_istendi" : "yayin_onaylandi", detay: { id, baslik: data.baslik, ...(not && { not }) } });
  tazele();
}

/** Marka yöneticisinin hazır videoya oluru: yayın onayı yerine geçer, video takvime girebilir. Yalnız izlediği sürüm için geçerlidir. */
export async function uyeOlurVer(id: string, onizleme: string): Promise<Sonuc> {
  const { alanlar, db, kullanici } = await oturum();
  const { data: is } = await db.from("isler").select("calisma_alani, baslik, onizleme").eq("id", id).maybeSingle();
  const alan = is && alanlar.find((a) => a.id === is.calisma_alani);
  if (!alan || alan.rol === "uye") return { hata: "Oluru yalnız markanın yöneticileri verebilir." };
  if (is.onizleme !== onizleme) return { hata: "Videonun yeni sürümü geldi. Sayfayı yenileyip yeniden izle." };
  const simdi = new Date().toISOString();
  const { data, error } = await yoneticiIstemci().from("isler").update({ yayin_onayi: simdi, guncelleme: simdi })
    .eq("id", id).eq("calisma_alani", alan.id).eq("durum", "hazir").eq("onizleme", onizleme).is("yayin_onayi", null).is("duzeltme", null).select("id").maybeSingle();
  if (error) return { hata: error.message };
  if (!data) return { hata: "Bu video artık karar beklemiyor." };
  await olayYaz({ calisma_alani: alan.id, kullanici: kullanici.id, tur: "yayin_onaylandi", detay: { id, baslik: is.baslik } });
  tazele();
}

/** Üyenin hazır video için istediği düzeltme. Görüntü kredisi kullanmayan video hemen sıraya girer; kullanan, düzeltme notuyla yeniden onay bekler. */
export async function duzeltmeIste(id: string, metin: string): Promise<Sonuc> {
  const { alanlar, db, kullanici } = await oturum(), not = metin.trim().slice(0, 600);
  if (!not) return { hata: "Ne değişeceğini yaz." };
  const { data: is } = await db.from("isler").select("calisma_alani, baslik, kredi_sinir").eq("id", id).maybeSingle();
  const alan = is && alanlar.find((a) => a.id === is.calisma_alani);
  if (!alan || alan.rol === "uye") return { hata: "Düzeltmeyi yalnız markanın yöneticileri isteyebilir." };
  if (await bugunkuDuzeltme(kullanici.id, id) >= GUNLUK_DUZELTME) return { hata: `Bu video için bugün ${GUNLUK_DUZELTME} düzeltme istedin. Yarın yeniden isteyebilirsin.` };
  const simdi = new Date().toISOString();
  const { data, error } = await yoneticiIstemci().from("isler").update({ ...(is.kredi_sinir === 0 ? { durum: "onaylandi", onay_zamani: simdi } : { durum: "bekliyor" }), duzeltme: not, guncelleme: simdi })
    .eq("id", id).eq("calisma_alani", alan.id).eq("durum", "hazir").not("onizleme", "is", null).is("yayin_onayi", null).is("duzeltme", null).select("id").maybeSingle();
  if (error) return { hata: error.message };
  if (!data) return { hata: "Bu video artık karar beklemiyor." };
  await olayYaz({ calisma_alani: alan.id, kullanici: kullanici.id, tur: "duzeltme_istendi", detay: { id, baslik: is.baslik, not } });
  tazele();
}

export async function istekSil(f: FormData) {
  const { db, alan } = await alanliOturum();
  const { data } = await db.from("isler").delete().eq("id", String(f.get("id"))).eq("calisma_alani", alan.id).is("onizleme", null).select("ekler");
  await fotoSil((data ?? []).flatMap((i) => ekOku(i.ekler).foto));
  tazele();
}

export async function markaKaydet(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { alan, kullanici, profil, yonetebilir } = await alanliOturum();
  if (!yonetebilir) return { hata: "Marka bilgisini yalnız alanın yöneticileri değiştirebilir." };
  const m = markaSema.parse(Object.fromEntries(f));
  const { error } = await yoneticiIstemci().from("uretim").update(profil?.yonetici ? { marka: m, marka_taslak: null } : { marka_taslak: m }).eq("calisma_alani", alan.id);
  if (error) return { hata: error.message };
  await olayYaz({ calisma_alani: alan.id, kullanici: kullanici.id, tur: "marka_bilgisi", detay: { onayli: !!profil?.yonetici } });
  tazele();
  return { bilgi: profil?.yonetici ? "Kaydedildi." : "Onaya gönderildi." };
}

/** Onaylanan metin, yöneticinin ekranda gördüğü metin olmalı: arada değiştiyse işlem yapılmaz. */
export async function markaSonuclandir(f: FormData) {
  const { kullanici } = await onayci(), alan = String(f.get("alan")), db = yoneticiIstemci();
  const { data } = await db.from("uretim").select("marka_taslak").eq("calisma_alani", alan).maybeSingle();
  if (!data?.marka_taslak || JSON.stringify(markaSema.parse(data.marka_taslak)) !== f.get("gorulen")) throw new Error("Metin bu arada değişti. Sayfayı yenileyip yeniden bak.");
  const kabul = f.get("kabul") === "1";
  const { error } = await db.from("uretim").update({ ...(kabul ? { marka: data.marka_taslak } : {}), marka_taslak: null }).eq("calisma_alani", alan);
  if (error) throw new Error(error.message);
  await olayYaz({ calisma_alani: alan, kullanici: kullanici.id, tur: kabul ? "marka_onaylandi" : "marka_reddedildi" });
  tazele();
}
