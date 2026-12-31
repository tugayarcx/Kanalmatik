"use server";
import { revalidatePath } from "next/cache";
import { alanliOturum } from "@/lib/oturum";
import { planIptal, planla, planTekrar } from "@/lib/yayin";

type Sonuc = { hata?: string; bilgi?: string } | undefined;

async function yetkili(f: FormData) {
  const o = await alanliOturum(String(f.get("alan") || ""));
  if (!o.yonetebilir) throw new Error("Paylaşımı yalnız alanın yöneticileri planlar.");
  return o;
}

export async function paylasimPlanla(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { alan, kullanici } = await yetkili(f);
  const gun = String(f.get("gun") || ""), saat = String(f.get("saat") || ""), baslik = String(f.get("baslik") || "").trim().slice(0, 120), aciklama = String(f.get("aciklama") || "").trim().slice(0, 5000);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gun) || !/^\d{2}:\d{2}$/.test(saat)) return { hata: "Gün ve saat seç." };
  if (!baslik) return { hata: "Başlığı yaz." };
  const hata = await planla({ alan: alan.id, kullanici: kullanici.id, is: String(f.get("is")), hesaplar: f.getAll("hesap").map(String), gun, saat, baslik, aciklama, yapay: f.get("yapay") === "on" });
  if (hata) return { hata };
  revalidatePath("/panel", "layout");
  return { bilgi: "Planlandı. Saati gelince kendiliğinden çıkar." };
}

export async function paylasimIptal(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { alan, kullanici } = await yetkili(f), n = await planIptal(alan.id, kullanici.id, f.getAll("plan").map(String));
  revalidatePath("/panel", "layout");
  return n ? { bilgi: "İptal edildi." } : { hata: "Bu paylaşım artık iptal edilemiyor." };
}

export async function paylasimTekrar(_: Sonuc, f: FormData): Promise<Sonuc> {
  const { alan, kullanici } = await yetkili(f), n = await planTekrar(alan.id, kullanici.id, f.getAll("plan").map(String));
  revalidatePath("/panel", "layout");
  return n ? { bilgi: "15 dakika sonra yeniden denenecek." } : { hata: "Bu paylaşım artık yeniden denenemiyor." };
}
