import "server-only";
import { randomUUID } from "node:crypto";
import { dogrudanMi, igDurum, igHazirla, igYayinla, IzinDustu, KesinHata, ytYukle, type Dogrudan } from "./dogrudan";
import { istanbuldan } from "./relay";
import { baglantiyiSenkronizeEt, olayYaz } from "./senk";
import { coz } from "./sifre";
import { yoneticiIstemci } from "./supabase/admin";

/** Doğrudan bağlı hesaplara zamanında paylaşım. Aynı video iki kez çıkmasın diye satır önce "publishing" yapılır;
    platformdan kesin cevap gelmezse yeniden denenmez, önce ne olduğuna bakılır. */
const DK = 60_000, HAZIRLIK = 15 * DK, GEC = 6 * 60 * DK, TAKILDI = 12 * DK;
const AD = { instagram: "Instagram", youtube: "YouTube" };
const BELIRSIZ = "YouTube'dan cevap gelmedi. Video çıkmış olabilir, yeniden denemeden önce kanala bak.";

export type Plan = { alan: string; kullanici: string; is: string; hesaplar: string[]; gun: string; saat: string; baslik: string; aciklama: string; yapay: boolean };

/** Oluru verilmiş hazır videoyu seçilen hesaplara planlar. Yetki kontrolü çağıranda. Hata metni döner. */
export async function planla(p: Plan): Promise<string | null> {
  const db = yoneticiIstemci(), zaman = istanbuldan(`${p.gun} ${p.saat}`), fark = zaman.getTime() - Date.now();
  if (!(fark > 10 * DK)) return "En az 10 dakika sonrasını seç.";
  if (fark > 60 * 24 * 60 * DK) return "En çok 60 gün sonrasını seç.";
  const { data: hs, error } = await db.from("hesaplar").select("id, platform, kaynak_id").eq("calisma_alani", p.alan).in("id", p.hesaplar);
  const hesaplar = (hs || []).filter((h) => dogrudanMi(h.kaynak_id.split(":")[0]));
  if (error || !hesaplar.length || hesaplar.length !== new Set(p.hesaplar).size) return "Paylaşılacak hesabı seç.";
  if (hesaplar.some((h) => h.platform === "instagram") && p.aciklama.length > 2200) return "Instagram açıklaması en çok 2200 harf olabilir.";
  if (hesaplar.some((h) => h.platform === "youtube") && (/[<>]/.test(p.baslik + p.aciklama) || p.baslik.length > 100)) return "YouTube başlığı en çok 100 harf olabilir; başlıkta ve açıklamada < > kullanılamaz.";
  // Durum koşullu değişir: iki kez basılırsa ya da üretim ajanı videoyu almışsa ikinci plan açılmaz.
  const { data: is } = await db.from("isler").update({ durum: "planlandi", guncelleme: new Date().toISOString() })
    .eq("id", p.is).eq("calisma_alani", p.alan).eq("durum", "hazir").not("yayin_onayi", "is", null).is("duzeltme", null).like("onizleme", "https://%.mp4").select("onizleme").maybeSingle();
  if (!is) return "Bu video şu an planlanamıyor. Sayfayı yenileyip yeniden bak.";
  const { error: e1 } = await db.from("paylasimlar").insert(hesaplar.map((h) => ({
    calisma_alani: p.alan, hesap: h.id, kaynak_id: "plan:" + randomUUID(), baslik: p.baslik, aciklama: p.aciklama, yapay: p.yapay, video: is.onizleme, is_id: p.is,
    zaman: zaman.toISOString(), yerel_gun: p.gun, yerel_saat: p.saat, durum: "scheduled",
  })));
  if (e1) { console.error("plan yazılamadı", e1.message); await isiGuncelle(p.is); return "Planlanamadı. Yeniden dene."; }
  await olayYaz({ calisma_alani: p.alan, kullanici: p.kullanici, tur: "paylasim_planlandi", detay: { baslik: p.baslik, hesap: hesaplar.length } });
  return null;
}

/** Henüz çıkmamış ya da çıkamamış planları siler. Çıkmakta olana dokunmaz. */
export async function planIptal(alan: string, kullanici: string, idler: string[]) {
  const { data, error } = await yoneticiIstemci().from("paylasimlar").delete().eq("calisma_alani", alan).in("id", idler).like("kaynak_id", "plan:%").in("durum", ["scheduled", "failed"]).select("is_id, baslik");
  if (error) throw new Error(error.message);
  await isleriGuncelle(data);
  if (data.length) await olayYaz({ calisma_alani: alan, kullanici, tur: "paylasim_silindi", detay: { baslik: data[0].baslik } });
  return data.length;
}

/** Çıkamayan planları 15 dakika sonraya yeniden koyar. */
export async function planTekrar(alan: string, kullanici: string, idler: string[]) {
  const zaman = new Date(Date.now() + HAZIRLIK), yerel = zaman.toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" });
  const { data, error } = await yoneticiIstemci().from("paylasimlar")
    .update({ durum: "scheduled", hata: null, kap: null, zaman: zaman.toISOString(), yerel_gun: yerel.slice(0, 10), yerel_saat: yerel.slice(11, 16), guncelleme: new Date().toISOString() })
    .eq("calisma_alani", alan).in("id", idler).like("kaynak_id", "plan:%").eq("durum", "failed").select("baslik");
  if (error) throw new Error(error.message);
  if (data.length) await olayYaz({ calisma_alani: alan, kullanici, tur: "paylasim_planlandi", detay: { baslik: data[0].baslik, yeniden: true } });
  return data.length;
}

/** Planı kalmayan iş: biri çıktıysa "yayında", hiç plan yoksa yeniden planlanabilsin diye "hazır" olur. Çıkamayan plan silinene ya da yeniden denenene kadar işi tutar. */
async function isiGuncelle(id: string) {
  const db = yoneticiIstemci(), { data, error } = await db.from("paylasimlar").select("durum").eq("is_id", id);
  if (error || data.some((x) => x.durum === "scheduled" || x.durum === "publishing")) return;
  const cikti = data.some((x) => x.durum === "published");
  if (!cikti && data.length) return;
  await db.from("isler").update({ durum: cikti ? "yayinda" : "hazir", guncelleme: new Date().toISOString() }).eq("id", id).eq("durum", "planlandi");
}
export const isleriGuncelle = async (l: { is_id: string | null }[] | null) => { for (const id of new Set((l || []).flatMap((x) => x.is_id ?? []))) await isiGuncelle(id); };

/** Bağlantı silinmeden önce çağrılır; hesapla birlikte silinecek planların işleri. */
export async function planliIsler(baglanti: string) {
  const db = yoneticiIstemci(), { data: hs } = await db.from("hesaplar").select("id").eq("baglanti", baglanti);
  return hs?.length ? (await db.from("paylasimlar").select("is_id").in("hesap", hs.map((h) => h.id)).like("kaynak_id", "plan:%")).data : [];
}

type Satir = { id: string; calisma_alani: string; hesap: string; is_id: string | null; baslik: string; aciklama: string; yapay: boolean; video: string; zaman: string; durum: string; kap: string | null; guncelleme: string };

/** Zamanlayıcının işi: yaklaşan Instagram videolarını hazırlar, saati gelenleri çıkarır, yarım kalanların sonucuna bakar. */
export async function sirayiIsle() {
  const db = yoneticiIstemci(), simdi = Date.now();
  const { data, error } = await db.from("paylasimlar").select("id, calisma_alani, hesap, is_id, baslik, aciklama, yapay, video, zaman, durum, kap, guncelleme")
    .like("kaynak_id", "plan:%").in("durum", ["scheduled", "publishing"]).lte("zaman", new Date(simdi + HAZIRLIK).toISOString()).order("zaman").limit(20);
  if (error) throw new Error(error.message);
  if (!data.length) return { bakilan: 0, cikan: 0 };
  const { data: hs, error: e1 } = await db.from("hesaplar").select("id, baglanti").in("id", [...new Set(data.map((x) => x.hesap))]);
  if (e1) throw new Error(e1.message);
  const { data: bs, error: e2 } = await db.from("baglantilar").select("id, tur, dis_kimlik, sifreli_anahtar").in("id", [...new Set(hs.map((h) => h.baglanti))]);
  if (e2) throw new Error(e2.message);
  const sonuc = await Promise.allSettled((data as Satir[]).map(async (s) => {
    const b = bs.find((x) => x.id === hs.find((h) => h.id === s.hesap)?.baglanti);
    return b && dogrudanMi(b.tur) ? isle(s, { id: b.id, tur: b.tur, kimlik: b.dis_kimlik, gizli: coz(b.sifreli_anahtar) }) : false;
  }));
  for (const x of sonuc) if (x.status === "rejected") console.error("paylaşım işlenemedi", String(x.reason?.message ?? x.reason));
  return { bakilan: data.length, cikan: sonuc.filter((x) => x.status === "fulfilled" && x.value).length };
}

async function yaz(s: Satir, onceki: string, alanlar: object) {
  const { data, error } = await yoneticiIstemci().from("paylasimlar").update({ ...alanlar, guncelleme: new Date().toISOString() }).eq("id", s.id).eq("durum", onceki).select("id").maybeSingle();
  if (error) throw error;
  return !!data;
}

async function isle(s: Satir, b: { id: string; tur: Dogrudan; kimlik: string; gizli: string }): Promise<boolean> {
  const db = yoneticiIstemci(), gecikme = Date.now() - new Date(s.zaman).getTime();
  const olmadi = async (hata: string) => {
    if (await yaz(s, s.durum, { durum: "failed", hata: hata.slice(0, 300) })) {
      await isleriGuncelle([s]);
      await olayYaz({ calisma_alani: s.calisma_alani, kaynak: "cron", tur: "paylasim_cikmadi", detay: { baslik: s.baslik, platform: b.tur } });
    }
    return false;
  };
  const cikti = async (kimlik: string, url: string | null) => {
    const { error } = await db.from("paylasimlar").update({ durum: "published", url, hata: null, kaynak_id: `${b.tur}:${kimlik}`, guncelleme: new Date().toISOString() }).eq("id", s.id);
    // Eşitleme aynı yayını bizden önce yazdıysa plan satırı fazladır; is_id öteki satıra geçer.
    if (error?.code === "23505") {
      await db.from("paylasimlar").update({ is_id: s.is_id }).eq("calisma_alani", s.calisma_alani).eq("kaynak_id", `${b.tur}:${kimlik}`);
      await db.from("paylasimlar").delete().eq("id", s.id);
    } else if (error) throw error;
    await isleriGuncelle([s]);
    await olayYaz({ calisma_alani: s.calisma_alani, kaynak: "cron", tur: "paylasim_cikti", detay: { baslik: s.baslik, platform: b.tur } });
    return true;
  };
  try {
    if (s.durum === "publishing") {
      if (Date.now() - new Date(s.guncelleme).getTime() < TAKILDI) return false; // başka bir tur şu an çıkarıyor
      if (b.tur === "youtube") return olmadi(BELIRSIZ);
      const d = await igDurum(b.gizli, s.kap!);
      if (d === "FINISHED") { await yaz(s, "publishing", { durum: "scheduled" }); return false; } // çıkmamış, sonraki turda yeniden
      if (d !== "PUBLISHED") return olmadi("Instagram videoyu yayınlayamadı. Yeniden dene.");
      // Çıkmış ama kimliği gelmemiş: gerçek yayını eşitleme getirir, plan satırı kalkar.
      if (s.is_id) await db.from("isler").update({ durum: "yayinda" }).eq("id", s.is_id).eq("durum", "planlandi");
      await db.from("paylasimlar").delete().eq("id", s.id);
      await baglantiyiSenkronizeEt(b.id).catch(() => {});
      return true;
    }
    if (gecikme > GEC) return olmadi("Saati kaçtı, eski saatte çıkmasın diye bekletildi. Yeniden dene.");
    if (b.tur === "instagram") {
      if (!s.kap) { await yaz(s, "scheduled", { kap: await igHazirla(b.gizli, b.kimlik, s) }); return false; }
      if (gecikme < 0) return false;
      const d = await igDurum(b.gizli, s.kap);
      if (d === "IN_PROGRESS") return gecikme > 60 * DK ? olmadi("Instagram videoyu bir saatte işleyemedi. Yeniden dene.") : false;
      if (d !== "FINISHED") return olmadi("Instagram videoyu kabul etmedi. Yeniden dene, olmazsa düzeltme iste.");
      if (!(await yaz(s, "scheduled", { durum: "publishing" }))) return false;
      s.durum = "publishing";
      const y = await igYayinla(b.gizli, b.kimlik, s.kap);
      return cikti(y.kimlik, y.url);
    }
    if (gecikme < 0 || !(await yaz(s, "scheduled", { durum: "publishing" }))) return false;
    s.durum = "publishing";
    const kimlik = await ytYukle(b.gizli, s);
    return cikti(kimlik, `https://www.youtube.com/watch?v=${kimlik}`);
  } catch (e) {
    if (e instanceof IzinDustu) return olmadi(`${AD[b.tur]} izni düşmüş. Hesabı yeniden bağla, sonra yeniden dene.`);
    if (e instanceof KesinHata) return olmadi(`${AD[b.tur]} kabul etmedi: ${e.message}`);
    throw e; // cevap belirsiz: satır olduğu gibi kalır, sonraki tur bakar
  }
}
