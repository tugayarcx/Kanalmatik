"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { alanliOturum, oturum } from "@/lib/oturum";
import { yoneticiIstemci } from "@/lib/supabase/admin";
import { sifrele, yeniApiAnahtari } from "@/lib/sifre";
import { kanallar, RelayHatasi } from "@/lib/relay";
import { baglantiyiSenkronizeEt, olayYaz } from "@/lib/senk";
import { davetLinki } from "@/lib/davet";

type Sonuc = { hata?: string; bilgi?: string; anahtar?: string; link?: string } | undefined;

async function yetkili() {
  const o = await alanliOturum();
  if (!o.yonetebilir) throw new Error("Bu işlem için çalışma alanında yönetici olmalısınız.");
  return o;
}

export async function alanOlustur(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { db } = await oturum();
  const ad = String(f.get("ad") || "").trim();
  if (!ad) return { hata: "Bir ad yazın." };
  const { data, error } = await db.rpc("calisma_alani_olustur", { p_ad: ad });
  if (error) return { hata: error.message };
  (await cookies()).set("ca", data as string, { path: "/", httpOnly: true, sameSite: "lax", maxAge: 31536000 });
  redirect("/panel/baglantilar");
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

/** Girişsiz görüntülemeyi açar/kapatır. Ana sayfada tek alan görünebildiği için yalnız platform yöneticisi yapar. */
export async function acikAyarla(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { alan, kullanici, profil } = await yetkili();
  if (!profil?.yonetici) return { hata: "Bunu yalnız platform yöneticisi değiştirebilir." };
  const acik = f.get("acik") === "1";
  const db = yoneticiIstemci();
  if (acik) await db.from("calisma_alanlari").update({ herkese_acik: false }).eq("herkese_acik", true);
  const { error } = await db.from("calisma_alanlari").update({ herkese_acik: acik }).eq("id", alan.id);
  if (error) return { hata: error.message };
  await olayYaz({ calisma_alani: alan.id, kullanici: kullanici.id, tur: "girissiz_goruntuleme", detay: { acik } });
  revalidatePath("/panel/ayarlar");
  return { bilgi: acik ? "Herkese açıldı." : "Kapatıldı." };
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
  await yoneticiIstemci().from("baglantilar").update({ sifreli_anahtar: sifrele(anahtar), anahtar_son4: anahtar.slice(-4), son_hata: null })
    .eq("id", id).eq("calisma_alani", alan.id);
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

export async function baglantiSil(f: FormData) {
  const { alan, kullanici } = await yetkili();
  await yoneticiIstemci().from("baglantilar").delete().eq("id", String(f.get("id"))).eq("calisma_alani", alan.id);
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
