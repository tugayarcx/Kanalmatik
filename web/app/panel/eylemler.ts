"use server";
import { istekIcerigi } from "@/lib/ekler";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ajansEvi } from "@/lib/adres";
import { bagliyorMu, dogrudanMi, girisAdresi, izniBirak } from "@/lib/dogrudan";
import { DILLER } from "@/lib/istek";
import { alanliOturum, oturum, OLURDA_ACILDI } from "@/lib/oturum";
import { yoneticiIstemci } from "@/lib/supabase/admin";
import { coz, sifrele, yeniApiAnahtari } from "@/lib/sifre";
import { kanallar, RelayHatasi } from "@/lib/relay";
import { baglantiyiSenkronizeEt, olayYaz } from "@/lib/senk";
import { isleriGuncelle, planliIsler } from "@/lib/yayin";
import { davetLinki } from "@/lib/davet";
import { istekEkle } from "./istekEylemleri";

type Sonuc = { hata?: string; bilgi?: string; anahtar?: string; link?: string } | undefined;

async function yetkili() {
  const o = await alanliOturum();
  if (!o.yonetebilir) throw new Error("Bu işlem için çalışma alanında yönetici olmalısınız.");
  return o;
}

async function alanAc(f: FormData): Promise<{ id: string } | { hata: string }> {
  const { db, kullanici } = await oturum();
  const ad = String(f.get("ad") || "").trim().slice(0, 80);
  if (!ad) return { hata: "Bir ad yaz." };
  const { data, error } = await db.rpc("calisma_alani_olustur", { p_ad: ad });
  if (error) return { hata: error.message };
  const id = data as string;
  if (!ajansEvi(await headers())) await olayYaz({ calisma_alani: id, kullanici: kullanici.id, tur: OLURDA_ACILDI });
  (await cookies()).set("ca", id, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 31536000 });
  return { id };
}

export async function alanOlustur(_: Sonuc, f: FormData): Promise<Sonuc> {
  const s = await alanAc(f);
  if ("hata" in s) return s;
  redirect("/panel/baglantilar");
}

/** İlk ekrandaki form: markası olmayana önce alanını açar, sonra isteği yazar. İstek her zamanki gibi onaya gider. */
export async function ilkIstek(once: Sonuc, f: FormData): Promise<Sonuc> {
  if (!String(f.get("baslik") || "").trim()) return { hata: "Videonun adını yaz." };
  const icerik = await istekIcerigi(f); // marka açılmadan önce bakılır
  if ("hata" in icerik) return icerik;
  if (!f.getAll("dil").length) return { hata: "En az bir dil seç." };
  const { alan } = await oturum();
  if (!alan) {
    const s = await alanAc(f);
    if ("hata" in s) return s;
    f.set("alan", s.id);
  } else f.delete("alan");
  const s = await istekEkle(once, f);
  if (s?.hata) {
    // Az önce açılan boş alan geri alınır: kalsaydı sayfa yenilenir, yazılanlar ve hata kaybolurdu.
    if (!alan) { await yoneticiIstemci().from("calisma_alanlari").delete().eq("id", String(f.get("alan"))); (await cookies()).delete("ca"); }
    return s;
  }
  redirect("/panel");
}

export async function alanSec(f: FormData) {
  const { alanlar } = await oturum();
  const id = String(f.get("id"));
  if (alanlar.some((a) => a.id === id)) (await cookies()).set("ca", id, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 31536000 });
  revalidatePath("/panel", "layout");
}

export async function alanAyarla(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { db, alan } = await yetkili();
  const hedef = Math.max(1, Math.min(60, Number(f.get("hedef_gun")) || 7));
  const ad = String(f.get("ad") || "").trim() || alan.ad;
  const { error } = await db.from("calisma_alanlari").update({ ad, hedef_gun: hedef }).eq("id", alan.id);
  if (error) return { hata: error.message };
  revalidatePath("/panel", "layout");
  return { bilgi: "Kaydedildi." };
}

/** Kişiyi Instagram'ın ya da Google'ın izin sayfasına yollar. Dönüş: /panel/baglantilar/donus/<platform> */
export async function hesapBagla(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { alan, kullanici } = await yetkili();
  const platform = f.get("platform"), dil = String(f.get("dil") || "tr");
  if (!dogrudanMi(platform) || !(dil in DILLER) || ajansEvi(await headers()) || !bagliyorMu(platform, kullanici.email)) return { hata: "Bu hesap şu an bağlanamıyor." };
  const durum = randomBytes(24).toString("base64url");
  (await cookies()).set("bagla_" + platform, [durum, alan.id, dil].join("|"), { path: "/panel/baglantilar", httpOnly: true, secure: !!process.env.VERCEL, sameSite: "lax", maxAge: 900 });
  redirect(girisAdresi(platform, durum));
}

export async function relayBagla(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { alan, kullanici } = await yetkili();
  const anahtar = String(f.get("anahtar") || "").trim();
  const ad = String(f.get("ad") || "").trim() || "Relay";
  if (!anahtar.startsWith("relay_")) return { hata: "Relay anahtarı relay_ ile başlar. Relay'de Hesaplar sayfasındaki Anahtar üret düğmesiyle alın." };
  try {
    await kanallar(anahtar);
  } catch (e) {
    return { hata: e instanceof RelayHatasi && e.durum === 401 ? "Relay bu anahtarı kabul etmedi." : "Relay'e ulaşılamadı: " + String((e as Error).message) };
  }
  let sifreli: string;
  try {
    sifreli = sifrele(anahtar);
  } catch {
    return { hata: "Sitenin şifreleme anahtarı (KANALMATIK_SIFRE_ANAHTARI) ayarlı değil. Site yöneticisine haber verin." };
  }
  const db = yoneticiIstemci();
  const { data, error } = await db.from("baglantilar")
    .insert({ calisma_alani: alan.id, tur: "relay", ad, sifreli_anahtar: sifreli, anahtar_son4: anahtar.slice(-4) })
    .select("id").single();
  if (error) return { hata: error.message };
  await olayYaz({ calisma_alani: alan.id, kullanici: kullanici.id, tur: "baglanti_eklendi", detay: { ad } });
  try {
    const s = await baglantiyiSenkronizeEt(data.id);
    revalidatePath("/panel", "layout");
    return { bilgi: `Bağlandı: ${s.hesap} hesap, ${s.paylasim} paylaşım bulundu.` };
  } catch (e) {
    return { hata: "Bağlandı ama ilk eşitleme başarısız: " + (e as Error).message };
  }
}

export async function baglantiAnahtariniYenile(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { alan } = await yetkili();
  const id = String(f.get("id")), anahtar = String(f.get("anahtar") || "").trim();
  try {
    await kanallar(anahtar);
  } catch {
    return { hata: "Relay bu anahtarı kabul etmedi." };
  }
  const db = yoneticiIstemci(), yeni = { sifreli_anahtar: sifrele(anahtar), anahtar_son4: anahtar.slice(-4), son_hata: null };
  const { data } = await db.from("baglantilar").update(yeni).eq("id", id).eq("tur", "relay").eq("calisma_alani", alan.id).select("id").maybeSingle();
  if (!data) return { hata: "Bağlantı bulunamadı." };
  await db.from("baglantilar").update(yeni).eq("kopya", id); // aynı anahtarla başka alana taşınmış kanallar
  await baglantiyiSenkronizeEt(id).catch(() => {});
  revalidatePath("/panel", "layout");
  return { bilgi: "Anahtar güncellendi." };
}

export async function senkronizeEt(f: FormData) {
  const { alan } = await alanliOturum();
  const db = yoneticiIstemci();
  const { data } = await db.from("baglantilar").select("id").eq("calisma_alani", alan.id);
  const id = f.get("id");
  await Promise.allSettled((data || []).filter((b) => !id || b.id === id).map((b) => baglantiyiSenkronizeEt(b.id)));
  revalidatePath("/panel", "layout");
}

/** Bir Relay kanalını kişinin yönettiği başka bir alandan buraya alır. Anahtar yeniden sorulmaz, paylaşımlar Relay'de aynı kalır. */
export async function kanalTasi(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { alan, alanlar, kullanici } = await yetkili();
  const [kaynakId, ...ad] = String(f.get("kanal") || "").split("|"), kanal = ad.join("|");
  const yonettigi = alanlar.filter((a) => a.rol !== "uye" && a.id !== alan.id).map((a) => a.id);
  const db = yoneticiIstemci(), SUTUN = "id, calisma_alani, ad, sifreli_anahtar, anahtar_son4, kopya, kanallar, haric";
  const { data: k } = await db.from("baglantilar").select(SUTUN).eq("tur", "relay").eq("id", kaynakId).in("calisma_alani", yonettigi).maybeSingle();
  const { count } = await db.from("hesaplar").select("id", { count: "exact", head: true }).eq("baglanti", kaynakId).eq("kanal", kanal);
  if (!k || !count) return { hata: "Bir kanal seç." };
  const asil = k.kopya ?? k.id;
  const { data: buradakiler } = await db.from("baglantilar").select(SUTUN).eq("tur", "relay").eq("calisma_alani", alan.id);
  const h = (buradakiler || []).find((b) => b.id === asil || b.kopya === asil);
  const { data: hedef, error } = h
    ? await db.from("baglantilar").update({ haric: h.haric.filter((x: string) => x !== kanal), ...(h.kanallar ? { kanallar: [...new Set([...h.kanallar, kanal])] } : {}) }).eq("id", h.id).select("id").single()
    : await db.from("baglantilar").insert({ calisma_alani: alan.id, ad: k.ad, sifreli_anahtar: k.sifreli_anahtar, anahtar_son4: k.anahtar_son4, kopya: asil, kanallar: [kanal] }).select("id").single();
  if (error) return { hata: error.message };
  const kalan = k.kanallar?.filter((x: string) => x !== kanal);
  const { error: e2 } = kalan && !kalan.length ? await db.from("baglantilar").delete().eq("id", k.id)
    : await db.from("baglantilar").update(kalan ? { kanallar: kalan } : { haric: [...new Set([...k.haric, kanal])] }).eq("id", k.id);
  if (e2) return { hata: e2.message };
  await db.from("hesaplar").delete().eq("baglanti", k.id).eq("kanal", kanal);
  await olayYaz({ calisma_alani: alan.id, kullanici: kullanici.id, tur: "kanal_tasindi", detay: { kanal } });
  const s = await baglantiyiSenkronizeEt(hedef.id).catch((e) => ({ hata: (e as Error).message }));
  revalidatePath("/panel", "layout");
  return "hata" in s ? { hata: "Taşındı ama ilk eşitleme başarısız: " + s.hata } : { bilgi: `${kanal} bu alana taşındı.` };
}

export async function baglantiSil(f: FormData) {
  const { alan, kullanici } = await yetkili();
  const db = yoneticiIstemci(), isler = await planliIsler(String(f.get("id")));
  const { data: b } = await db.from("baglantilar").delete().eq("id", String(f.get("id"))).eq("calisma_alani", alan.id).select("tur, dis_kimlik, sifreli_anahtar").maybeSingle();
  if (b && dogrudanMi(b.tur)) {
    await isleriGuncelle(isler);
    // Aynı hesap başka bir alanda da bağlıysa izin orada hâlâ kullanılıyor.
    const { count } = await db.from("baglantilar").select("id", { count: "exact", head: true }).eq("tur", b.tur).eq("dis_kimlik", b.dis_kimlik);
    if (!count) await izniBirak(b.tur, coz(b.sifreli_anahtar));
  }
  await olayYaz({ calisma_alani: alan.id, kullanici: kullanici.id, tur: "baglanti_silindi" });
  revalidatePath("/panel", "layout");
}

export async function hesapGuncelle(f: FormData) {
  const { db, alan } = await yetkili();
  await db.from("hesaplar").update({ gorunen_ad: String(f.get("gorunen_ad") || "").trim() || null, aktif: f.get("aktif") === "on" })
    .eq("id", String(f.get("id"))).eq("calisma_alani", alan.id);
  revalidatePath("/panel", "layout");
}

export async function davetEt(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { db, alan, kullanici, profil } = await yetkili();
  const email = String(f.get("email") || "").trim().toLowerCase();
  const rol = f.get("rol") === "yonetici" ? "yonetici" : "uye";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { hata: "Geçerli bir e-posta yazın." };
  const { data, error } = await db.from("davetler").insert({ calisma_alani: alan.id, email, rol, davet_eden: kullanici.id }).select("kod").single();
  if (error) return { hata: error.message };
  revalidatePath("/panel/ekip");
  const imzali = !!profil?.yonetici;
  return { link: davetLinki(data.kod, imzali), bilgi: `${email} için davet linki hazır. Linki yalnız ona gönder. ${imzali ? "Açınca şifresini belirleyip ekibe katılır. 7 gün geçerli." : "Aynı e-postayla girince ekibe katılır."}` };
}

export async function davetSil(f: FormData) {
  const { db, alan } = await yetkili();
  await db.from("davetler").delete().eq("id", String(f.get("id"))).eq("calisma_alani", alan.id);
  revalidatePath("/panel/ekip");
}

export async function uyeRolu(f: FormData) {
  const { db, alan } = await yetkili();
  const rol = f.get("rol") === "yonetici" ? "yonetici" : "uye";
  await db.from("uyeler").update({ rol }).eq("calisma_alani", alan.id).eq("kullanici", String(f.get("kullanici"))).neq("rol", "sahip");
  revalidatePath("/panel/ekip");
}

export async function uyeCikar(f: FormData) {
  const { db, alan } = await yetkili();
  await db.from("uyeler").delete().eq("calisma_alani", alan.id).eq("kullanici", String(f.get("kullanici"))).neq("rol", "sahip");
  revalidatePath("/panel/ekip");
}

export async function apiAnahtariUret(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { alan, kullanici, yonetebilir } = await alanliOturum();
  const yazabilir = f.get("yazabilir") === "on";
  if (yazabilir && !yonetebilir) return { hata: "Planlama izni olan anahtarı yalnız yöneticiler üretebilir." };
  const ad = String(f.get("ad") || "").trim() || "Claude";
  const a = yeniApiAnahtari();
  const { error } = await yoneticiIstemci().from("api_anahtarlari")
    .insert({ calisma_alani: alan.id, kullanici: kullanici.id, ad, onek: a.onek, ozet: a.ozet, yazabilir });
  if (error) return { hata: error.message };
  await olayYaz({ calisma_alani: alan.id, kullanici: kullanici.id, tur: "api_anahtari_uretildi", detay: { ad, yazabilir } });
  revalidatePath("/panel/claude");
  return { anahtar: a.acik };
}

export async function apiAnahtariIptal(f: FormData) {
  const { db, alan } = await alanliOturum();
  await db.from("api_anahtarlari").update({ iptal: new Date().toISOString() }).eq("id", String(f.get("id"))).eq("calisma_alani", alan.id);
  revalidatePath("/panel/claude");
}

export async function profilAyarla(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { db, kullanici } = await oturum();
  const { error } = await db.from("profiller").update({ ad: String(f.get("ad") || "").trim() || null }).eq("id", kullanici.id);
  return error ? { hata: error.message } : { bilgi: "Kaydedildi." };
}

/* ---- Platform yöneticisi ---- */
export async function yoneticilikAyarla(f: FormData) {
  const { profil } = await oturum();
  if (!profil?.yonetici) throw new Error("yetki yok");
  const id = String(f.get("id"));
  if (id === profil.id) return; // kendini düşüremez
  await yoneticiIstemci().from("profiller").update({ yonetici: f.get("deger") === "1" }).eq("id", id);
  revalidatePath("/admin");
}

/** Üretim ajanının bütün alanların onaylı işlerini okuduğu anahtar. */
export async function ajanAnahtariUret(_: Sonuc): Promise<Sonuc> {
  const { profil, alan, kullanici } = await alanliOturum();
  if (!profil?.yonetici) return { hata: "Bunu yalnız platform yöneticisi yapabilir." };
  const db = yoneticiIstemci(), a = yeniApiAnahtari();
  const { error } = await db.from("api_anahtarlari").insert({ calisma_alani: alan.id, kullanici: kullanici.id, ad: "Üretim ajanı", onek: a.onek, ozet: a.ozet, ajan: true });
  if (error) return { hata: error.message };
  await db.from("api_anahtarlari").update({ iptal: new Date().toISOString() }).eq("ajan", true).is("iptal", null).neq("ozet", a.ozet);
  await olayYaz({ kullanici: kullanici.id, tur: "ajan_anahtari_uretildi" });
  revalidatePath("/admin");
  return { anahtar: a.acik };
}
