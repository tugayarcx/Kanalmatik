import { z } from "zod";
import { DILLER, EN_COK_BEKLEYEN, IS_SUTUNLARI, krediTopla, markaSema, bekleyenSayisi, type Is } from "@/lib/istek";
import { ekOku, fotoLinkleri } from "@/lib/ekler";
import { ADIM_TURLERI } from "@/lib/adimTipleri";
import { DURAK_ADLARI, URETIM_ADIMI } from "@/lib/adim";
import { ajanDogrula } from "@/lib/mcp";
import { olayYaz } from "@/lib/senk";
import { yoneticiIstemci } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const ACIK_IS = ["onaylandi", "yapiliyor", "hazir", "planlandi"];
/** Yeni önizleme gelince eski yayın onayı ve düzeltme isteği geçersizdir: video yeniden izlenir. */
const YENI_ONIZLEME = { yayin_onayi: null, duzeltme: null };
const cevapla = (g: object, status = 200) => Response.json(g, { status, headers: { "cache-control": "no-store" } });

/** Üretim ajanı: bütün alanların ONAYLI marka bilgisi ve ONAYLI işleri. Onay bekleyenlerin içeriği bilerek verilmez. */
export async function GET(istek: Request) {
  if (!(await ajanDogrula(istek))) return cevapla({ hata: "Yetki yok" }, 401);
  const db = yoneticiIstemci();
  const [{ data: alanlar, error }, { data: isler, error: e2 }, bekleyen] = await Promise.all([
    db.from("uretim").select("calisma_alani, marka, calisma_alanlari(ad)"),
    db.from("isler").select(IS_SUTUNLARI).in("durum", ACIK_IS).order("onay_zamani"),
    bekleyenSayisi().then((b) => b.onay),
  ]);
  if (error || e2) return cevapla({ hata: "Veritabanı okunamadı" }, 500);
  const ids = (isler || []).map((i) => i.id);
  const { data: kredi } = ids.length ? await db.from("kredi_ozeti").select("is_id, calisma_alani, kredi, ses").in("is_id", ids) : { data: [] };
  const harcanan = krediTopla(kredi, "is_id");
  // Fotoğraf linkleri 6 saat açık kalır. Açılamazsa öteki işler yine okunur, sayı eksik olduğunu gösterir.
  const foto = await fotoLinkleri((isler || []).flatMap((i) => ekOku(i.ekler).foto)).catch((e) => (console.error("istek fotoğrafları açılamadı", e), new Map<string, string>()));
  const ekler = (x: unknown) => { const e = ekOku(x); return { fotograf_sayisi: e.foto.length, fotograflar: e.foto.flatMap((y) => foto.get(y) ?? []), ornek_linkler: e.linkler, hazir_metin: e.metin }; };
  return cevapla({
    onay_bekleyen: bekleyen,
    alanlar: (alanlar || []).map((a) => ({
      id: a.calisma_alani, ad: (a.calisma_alanlari as unknown as { ad: string }).ad, marka: markaSema.parse(a.marka ?? {}),
      isler: ((isler || []) as Is[]).filter((i) => i.calisma_alani === a.calisma_alani).map(({ yazan, calisma_alani, ...i }) => ({
        ...i, ekler: ekler(i.ekler), kredi_harcanan: harcanan(i.id).goruntu, ses_harcanan: harcanan(i.id).ses, kredi_kalan: (i.kredi_sinir ?? 0) - harcanan(i.id).goruntu })),
    })),
  });
}

const govde = z.discriminatedUnion("islem", [
  z.object({ islem: z.literal("is"), id: z.uuid(), durum: z.enum(["yapiliyor", "hazir", "planlandi", "yayinda"]).optional(),
    onizleme: z.string().startsWith("https://").max(500).optional(), cevap: z.string().max(1000).optional() }),
  z.object({ islem: z.literal("istek"), alan: z.uuid(), baslik: z.string().trim().min(1).max(120), prompt: z.string().trim().min(1).max(6000),
    diller: z.array(z.enum(Object.keys(DILLER) as (keyof typeof DILLER)[])).min(1).default(["tr"]), istenen_gun: z.iso.date().optional() }).strict(),
  // Videonun gerçekten yapılan adımı; üye bunu bantta görür. `zaman` verilmezse şimdi.
  z.object({ islem: z.literal("adim"), id: z.uuid(), durak: z.enum(DURAK_ADLARI), adim: z.enum(ADIM_TURLERI), metin: z.string().trim().min(1).max(200),
    zaman: z.iso.datetime({ offset: true }).refine((t) => Date.parse(t) <= Date.now() + 60_000, "gelecekte olamaz").optional() }).strict(),
  z.object({ islem: z.literal("kredi"), is: z.uuid().optional(), alan: z.uuid().optional(), kredi: z.number().min(-10000).max(10000),
    saglayici: z.enum(["higgsfield", "elevenlabs"]), aciklama: z.string().max(300).optional() }).refine((x) => x.is || x.alan, "is ya da alan gerekli"),
]);

/** İşin durumunu günceller, harcanan krediyi yazar ya da onaya yeni istek bırakır. Onaysız işe dokunamaz, hiçbir isteği onaylayamaz. */
export async function POST(istek: Request) {
  const ajan = await ajanDogrula(istek);
  if (!ajan) return cevapla({ hata: "Yetki yok" }, 401);
  const p = govde.safeParse(await istek.json().catch(() => null));
  if (!p.success) return cevapla({ hata: "Geçersiz istek", ayrinti: z.prettifyError(p.error) }, 400);
  const db = yoneticiIstemci(), g = p.data;
  if (g.islem === "is") {
    const { islem, id, ...alanlar } = g;
    const { data, error } = await db.from("isler").update({ ...alanlar, ...(g.durum === "hazir" || g.onizleme ? YENI_ONIZLEME : {}), guncelleme: new Date().toISOString() }).eq("id", id).in("durum", ACIK_IS).select("calisma_alani, durum").maybeSingle();
    if (error) return cevapla({ hata: error.message }, 500);
    if (!data) return cevapla({ hata: "Onaylı ve açık böyle bir iş yok" }, 404);
    await olayYaz({ calisma_alani: data.calisma_alani, kaynak: "claude", tur: "is_guncellendi", detay: { id, durum: data.durum } });
    return cevapla({ tamam: true, durum: data.durum });
  }
  if (g.islem === "adim") {
    const { islem, zaman, ...detay } = g;
    const { data, error } = await db.from("isler").select("calisma_alani").eq("id", g.id).in("durum", ACIK_IS).maybeSingle();
    if (error) return cevapla({ hata: error.message }, 500);
    if (!data) return cevapla({ hata: "Onaylı ve açık böyle bir iş yok" }, 404);
    await olayYaz({ calisma_alani: data.calisma_alani, kaynak: "claude", tur: URETIM_ADIMI, detay, ...(zaman && { zaman }) });
    return cevapla({ tamam: true });
  }
  if (g.islem === "istek") {
    const { islem, alan: calisma_alani, ...istenen } = g;
    const { data: bekleyen, error: e1 } = await db.from("isler").select("id, baslik, prompt").eq("calisma_alani", calisma_alani).eq("durum", "bekliyor");
    if (e1) return cevapla({ hata: "Veritabanı okunamadı" }, 500);
    // Aynı istek yeniden gönderilirse ikinci kez yazılmaz.
    const ayni = bekleyen.find((i) => i.baslik === g.baslik && i.prompt === g.prompt);
    if (ayni) return cevapla({ tamam: true, id: ayni.id, durum: "bekliyor", zaten_vardi: true });
    if (bekleyen.length >= EN_COK_BEKLEYEN) return cevapla({ hata: `Onay bekleyen ${EN_COK_BEKLEYEN} istek var. Önce onların sonuçlanması gerekiyor.` }, 409);
    // Durum ve kredi sınırı bilerek yazılmaz: istek her zaman onay bekler, yalnız platform yöneticisi panelden onaylar.
    const { data, error } = await db.from("isler").insert({ calisma_alani, ...istenen, yazan: ajan.kullanici }).select("id, durum").single();
    if (error) return error.code === "23503" ? cevapla({ hata: "Böyle bir alan yok" }, 404) : cevapla({ hata: error.message }, 500);
    await olayYaz({ calisma_alani, kullanici: ajan.kullanici, kaynak: "claude", tur: "video_istendi", detay: { baslik: g.baslik, onayli: false } });
    return cevapla({ tamam: true, ...data });
  }
  let alan = g.alan, sinir: number | null = null;
  if (g.is) {
    const { data } = await db.from("isler").select("calisma_alani, kredi_sinir, onay_zamani").eq("id", g.is).maybeSingle();
    if (!data?.onay_zamani) return cevapla({ hata: "Onaylı böyle bir iş yok" }, 404);
    alan = data.calisma_alani; sinir = data.kredi_sinir;
  }
  const { error } = await db.from("kredi_hareketleri").insert({ calisma_alani: alan, is_id: g.is ?? null, kredi: g.kredi, saglayici: g.saglayici, aciklama: g.aciklama });
  if (error) return cevapla({ hata: error.message }, 500);
  if (sinir == null) return cevapla({ tamam: true });
  const { data } = await db.from("kredi_ozeti").select("is_id, calisma_alani, kredi, ses").eq("is_id", g.is!);
  const kalan = sinir - krediTopla(data, "is_id")(g.is!).goruntu;
  return cevapla({ tamam: true, kredi_kalan: kalan, sinir_asildi: kalan < 0 });
}
