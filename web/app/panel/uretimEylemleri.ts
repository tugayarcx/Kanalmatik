"use server";
import { revalidatePath } from "next/cache";
import { uretimOturumu } from "@/lib/oturum";
import { olayYaz } from "@/lib/senk";
import { ayarSema, type Secim } from "@/lib/uretim";

type Sonuc = { hata?: string; bilgi?: string } | undefined;

async function yetkili(alan?: string | null) {
  const o = await uretimOturumu(alan);
  if (!o.profil?.yonetici) throw new Error("Üretimi yalnız platform yöneticisi değiştirebilir."); // kredi harcatır
  return o;
}
type Oturum = Awaited<ReturnType<typeof yetkili>>;

async function yaz(o: Oturum, alanlar: { secim?: Secim; ayar?: object }, tur: string, detay: object) {
  const { data, error } = await o.db.from("uretim").update({ ...alanlar, guncelleme: new Date().toISOString() }).eq("calisma_alani", o.alan.id).select("calisma_alani");
  if (error || !data?.length) return error?.message ?? "Kaydedilemedi.";
  await olayYaz({ calisma_alani: o.alan.id, kullanici: o.kullanici.id, tur, detay });
  revalidatePath("/panel", "layout");
}

/** Konuyu tek bir gruba koyar; tur boşsa bütün gruplardan çıkarır. */
export async function konuSec(f: FormData) {
  const o = await yetkili(), id = String(f.get("id")), tur = String(f.get("tur"));
  if (!o.d.havuz.some((k) => k.id === id)) return;
  const s = { ...o.d.secim };
  for (const t of ["one", "atla", "hemen"] as const) s[t] = s[t].filter((x) => x !== id).concat(t === tur ? id : []);
  const hata = await yaz(o, { secim: s }, "konu_secildi", { id, tur });
  if (hata) throw new Error(hata);
}

export async function konuEkle(_: Sonuc, f: FormData): Promise<Sonuc> {
  const o = await yetkili(), konu = String(f.get("konu") || "").trim().slice(0, 200);
  if (!konu) return { hata: "Bir konu yaz." };
  if (o.d.secim.ozel.length >= 20) return { hata: "Bekleyen 20 konun var. Önce birini kaldır." };
  const hata = await yaz(o, { secim: { ...o.d.secim, ozel: [...new Set([...o.d.secim.ozel, konu])] } }, "konu_eklendi", { konu });
  return hata ? { hata } : { bilgi: "Eklendi. Ajan bir sonraki turunda bakar." };
}

export async function konuKaldir(f: FormData) {
  const o = await yetkili(), konu = String(f.get("konu"));
  const hata = await yaz(o, { secim: { ...o.d.secim, ozel: o.d.secim.ozel.filter((x) => x !== konu) } }, "konu_kaldirildi", { konu });
  if (hata) throw new Error(hata);
}

export async function ajanAyarla(_: Sonuc, f: FormData): Promise<Sonuc> {
  const o = await yetkili();
  const p = ayarSema.safeParse({ ...Object.fromEntries(f), aksam_turu: f.get("aksam_turu") === "on", pazar_ozeti: f.get("pazar_ozeti") === "on" });
  if (!p.success) return { hata: "Bir değer geçersiz. Sayıları ve saatleri kontrol et." };
  const hata = await yaz(o, { ayar: p.data }, "ajan_ayari", p.data);
  return hata ? { hata } : { bilgi: "Kaydedildi. Ajan bir sonraki turunda uygular." };
}

export async function revizeIste(_: Sonuc, f: FormData): Promise<Sonuc> {
  const o = await yetkili(f.get("alan") as string | null), video = String(f.get("video")), metin = String(f.get("metin") || "").trim().slice(0, 600);
  if (!metin) return { hata: "Ne değişeceğini yaz." };
  if (!o.d.videolar.some((v) => v.id === video)) return { hata: "Video bulunamadı." };
  const { error } = await o.db.from("revizeler").insert({ calisma_alani: o.alan.id, video, metin, yazan: o.kullanici.id });
  if (error) return { hata: error.message };
  await olayYaz({ calisma_alani: o.alan.id, kullanici: o.kullanici.id, tur: "revize_istendi", detay: { video } });
  revalidatePath("/panel", "layout");
  return { bilgi: `Gönderildi. Ajan bir sonraki turunda uygular (${o.d.ayar.tur_sabah}${o.d.ayar.aksam_turu ? ` ya da ${o.d.ayar.tur_aksam}` : ""}).` };
}
