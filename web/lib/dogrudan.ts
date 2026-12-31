import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { OLUR } from "./adres";

/** Instagram ve YouTube'a doğrudan bağlantı: kişi platformun kendi giriş sayfasında izin verir, şifresini görmeyiz. */
export const DOGRUDAN = ["instagram", "youtube"] as const;
export type Dogrudan = (typeof DOGRUDAN)[number];
export const dogrudanMi = (x: unknown): x is Dogrudan => DOGRUDAN.includes(x as Dogrudan);

/** İzin geri alınmış ya da süresi dolmuş: kişi yeniden bağlamalı. */
export class IzinDustu extends Error {}
/** Platform isteği açıkça geri çevirdi: işlem yapılmadı. Zaman aşımı ve 5xx böyle değildir, orada ne olduğu bilinmez. */
export class KesinHata extends Error {}
/** Kişinin düzeltebileceği bağlama sorunu. `kod` Bağlantılar sayfasındaki açıklamayı seçer. */
export class BaglamaHatasi extends Error {
  constructor(public kod: "izin" | "kanal" | "hesap") { super(kod); }
}

const GIZLI = {
  // Instagram "Unified Login" kullanır: izinler ve jetonun süresi Meta panelindeki yapılandırmada (INSTAGRAM_AYAR = config_id) seçilir.
  instagram: () => ({ kimlik: process.env.INSTAGRAM_AYAR && process.env.INSTAGRAM_KIMLIK, gizli: process.env.INSTAGRAM_GIZLI, acik: process.env.INSTAGRAM_ACIK }),
  youtube: () => ({ kimlik: process.env.YOUTUBE_KIMLIK, gizli: process.env.YOUTUBE_GIZLI, acik: process.env.YOUTUBE_ACIK }),
};
const ayar = (p: Dogrudan) => {
  const { kimlik, gizli } = GIZLI[p]();
  if (!kimlik || !gizli) throw new Error(`${p} bağlantısı ayarlı değil`);
  return { kimlik, gizli };
};

/** Platform onayı gelene kadar düğmeyi yalnız `*_ACIK` listesindeki e-postalar görür; "herkes" yazılınca herkese açılır. */
export function bagliyorMu(p: Dogrudan, email: string | undefined) {
  const { kimlik, gizli, acik = "" } = GIZLI[p]();
  const liste = acik.toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
  return !!kimlik && !!gizli && (liste.includes("herkes") || (!!email && liste.includes(email.toLowerCase())));
}

/** Platformların panelinde kayıtlı dönüş adresi. Birebir aynı olmalı. */
const donus = (p: Dogrudan) => `${OLUR}/panel/baglantilar/donus/${p}`;

const YT_IZIN = ["https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/youtube.upload"];

export function girisAdresi(p: Dogrudan, durum: string) {
  const ortak = { client_id: ayar(p).kimlik, redirect_uri: donus(p), response_type: "code", state: durum };
  return p === "instagram" // prompt=login: tarayıcıda Facebook açık olsa da "Instagram ile gir" seçeneği görünür
    ? "https://www.facebook.com/dialog/oauth?" + new URLSearchParams({ ...ortak, config_id: process.env.INSTAGRAM_AYAR!, prompt: "login" })
    : "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ ...ortak, scope: YT_IZIN.join(" "), access_type: "offline", prompt: "consent select_account" });
}

async function iste(adres: string, o: { govde?: Record<string, string>; jeton?: string; sure?: number } = {}): Promise<any> {
  const r = await fetch(adres, {
    method: o.govde ? "POST" : "GET",
    headers: o.jeton ? { Authorization: "Bearer " + o.jeton } : {},
    body: o.govde && new URLSearchParams(o.govde),
    cache: "no-store",
    signal: AbortSignal.timeout(o.sure ?? 20_000),
  });
  return cevap(r);
}
async function cevap(r: Response): Promise<any> {
  const v: any = await r.json().catch(() => null);
  if (r.ok && v && !v.error) return v;
  // Meta 190: jeton geçersiz; 10: izin yok ya da hesap kişisele çevrilmiş; 100/33: hesap artık bu izinde değil. Google invalid_grant: izin geri alınmış.
  const m = v?.error;
  if (m === "invalid_grant" || m?.code === 190 || m?.code === 10 || (m?.code === 100 && m.error_subcode === 33)) throw new IzinDustu();
  throw new (r.status >= 400 && r.status < 500 ? KesinHata : Error)(`HTTP ${r.status} ${String(v?.error?.error_user_msg ?? v?.error?.message ?? v?.error_message ?? v?.error_description ?? "").slice(0, 160)}`.trim());
}

const META = "https://graph.facebook.com/v27.0";
const YT = "https://www.googleapis.com/youtube/v3";
const GUN = 86_400_000;

export type Baglanan = { gizli: string; bitis: string | null; kimlik: string; uygulamaKimlik: string | null; ad: string };
export type Yayin = { kimlik: string; baslik: string; zaman: Date; url: string };

async function ytJeton(yenileme: string): Promise<string> {
  const { kimlik, gizli } = ayar("youtube");
  return (await iste("https://oauth2.googleapis.com/token", { govde: { client_id: kimlik, client_secret: gizli, grant_type: "refresh_token", refresh_token: yenileme } })).access_token;
}
async function ytKanal(jeton: string) {
  const k = (await iste(`${YT}/channels?part=snippet,contentDetails&mine=true`, { jeton })).items?.[0];
  return k && { kimlik: k.id as string, ad: (k.snippet.customUrl || k.snippet.title) as string, yuklenenler: k.contentDetails.relatedPlaylists.uploads as string };
}

/** Giriş sayfasından dönen tek kullanımlık kodu kalıcı izne çevirir. Instagram'da kişi birden çok hesap seçebilir, hepsi aynı jetonu paylaşır. */
export async function koduCevir(p: Dogrudan, kod: string): Promise<Baglanan[]> {
  const { kimlik, gizli } = ayar(p), ortak = { client_id: kimlik, client_secret: gizli, redirect_uri: donus(p), code: kod };
  if (p === "instagram") {
    const j = await iste(`${META}/oauth/access_token?` + new URLSearchParams(ortak)), jeton: string = j.access_token;
    const [ben, h] = await Promise.all([iste(`${META}/me?fields=id`, { jeton }), iste(`${META}/me/assigned_instagram_accounts?fields=id,username&limit=100`, { jeton })]);
    if (!h.data?.length) throw new BaglamaHatasi("hesap");
    const bitis = Number(j.expires_in) ? new Date(Date.now() + j.expires_in * 1000).toISOString() : null; // yapılandırmada "süresiz" seçili
    return h.data.map((x: any) => ({ gizli: jeton, bitis, kimlik: String(x.id), uygulamaKimlik: ben.id ? String(ben.id) : null, ad: "@" + x.username }));
  }
  const j = await iste("https://oauth2.googleapis.com/token", { govde: { ...ortak, grant_type: "authorization_code" } });
  const verilen = String(j.scope ?? "").split(" ");
  if (!j.refresh_token || !YT_IZIN.every((x) => verilen.includes(x))) throw new BaglamaHatasi("izin");
  const k = await ytKanal(j.access_token);
  if (!k) throw new BaglamaHatasi("kanal");
  return [{ gizli: j.refresh_token, bitis: null, kimlik: k.kimlik, uygulamaKimlik: null, ad: k.ad }];
}

/** Hesabın güncel adını ve son `gun` günde çıkan videolarını okur. */
export async function hesabiOku(p: Dogrudan, { gizli, kimlik }: { gizli: string; kimlik: string }, gun: number): Promise<{ ad: string; yayinlar: Yayin[] }> {
  const sinir = Date.now() - gun * GUN, yeni = (y: Yayin) => y.zaman.getTime() >= sinir;
  if (p === "instagram") {
    const [ben, m] = await Promise.all([
      iste(`${META}/${kimlik}?fields=username`, { jeton: gizli }),
      iste(`${META}/${kimlik}/media?fields=id,caption,permalink,timestamp,media_product_type&limit=50`, { jeton: gizli }),
    ]);
    const yayinlar = (m.data ?? []).filter((x: any) => x.media_product_type === "REELS")
      .map((x: any): Yayin => ({ kimlik: x.id, baslik: String(x.caption ?? "").split("\n")[0].slice(0, 120) || "Reels", zaman: new Date(x.timestamp), url: x.permalink })).filter(yeni);
    return { ad: "@" + ben.username, yayinlar };
  }
  const jeton = await ytJeton(gizli), k = await ytKanal(jeton);
  if (!k) throw new IzinDustu();
  // Hiç videosu olmayan kanalın listesi 404 döner.
  const l = await iste(`${YT}/playlistItems?` + new URLSearchParams({ part: "snippet,contentDetails,status", playlistId: k.yuklenenler, maxResults: "50" }), { jeton })
    .catch((e) => { if (String(e.message).startsWith("HTTP 404")) return { items: [] }; throw e; });
  const yayinlar = (l.items ?? []).filter((x: any) => x.status?.privacyStatus === "public" && x.contentDetails.videoPublishedAt)
    .map((x: any): Yayin => ({ kimlik: x.contentDetails.videoId, baslik: String(x.snippet.title).slice(0, 120), zaman: new Date(x.contentDetails.videoPublishedAt), url: `https://www.youtube.com/watch?v=${x.contentDetails.videoId}` })).filter(yeni);
  return { ad: k.ad, yayinlar };
}

type Yuk = { video: string; baslik: string; aciklama: string; yapay: boolean };

/** Reels'i Instagram'a hazırlatır. Yayınlanmaz; dönen kimlik 24 saat geçerlidir. */
export async function igHazirla(jeton: string, hesap: string, y: Yuk): Promise<string> {
  return (await iste(`${META}/${hesap}/media`, { jeton, sure: 60_000, govde: { media_type: "REELS", video_url: y.video, caption: y.aciklama, ...(y.yapay && { is_ai_generated: "true" }) } })).id;
}
/** IN_PROGRESS | FINISHED | PUBLISHED | ERROR | EXPIRED */
export const igDurum = async (jeton: string, kap: string): Promise<string> => (await iste(`${META}/${kap}?fields=status_code`, { jeton })).status_code;
export async function igYayinla(jeton: string, hesap: string, kap: string): Promise<{ kimlik: string; url: string | null }> {
  const { id } = await iste(`${META}/${hesap}/media_publish`, { jeton, sure: 90_000, govde: { creation_id: kap } });
  return { kimlik: String(id), url: await iste(`${META}/${id}?fields=permalink`, { jeton }).then((x) => x.permalink ?? null, () => null) }; // link gelmezse eşitleme getirir
}

const EN_BUYUK = 256 * 1024 * 1024;
/** Videoyu indirip YouTube'a herkese açık yükler. Dosya gönderilmeye başlamadan çıkan her hata kesindir. */
export async function ytYukle(yenileme: string, y: Yuk): Promise<string> {
  const jeton = await ytJeton(yenileme);
  const d = await fetch(y.video, { cache: "no-store", signal: AbortSignal.timeout(90_000) }).catch(() => null);
  if (!d?.ok || Number(d.headers.get("content-length")) > EN_BUYUK) throw new KesinHata("video dosyası alınamadı");
  const dosya = await d.arrayBuffer().catch(() => { throw new KesinHata("video dosyası yarım geldi"); });
  const o = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST", signal: AbortSignal.timeout(30_000),
    headers: { Authorization: "Bearer " + jeton, "Content-Type": "application/json", "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(dosya.byteLength) },
    body: JSON.stringify({ snippet: { title: y.baslik, description: y.aciklama }, status: { privacyStatus: "public", selfDeclaredMadeForKids: false, containsSyntheticMedia: y.yapay } }),
  }).catch(() => { throw new KesinHata("yükleme başlatılamadı"); });
  const adres = o.headers.get("location");
  if (!o.ok || !adres) { await cevap(o); throw new KesinHata("yükleme başlatılamadı"); }
  return (await cevap(await fetch(adres, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: dosya, signal: AbortSignal.timeout(180_000) }))).id;
}

/** Kaldırılan bağlantının iznini platformda da kapatır. Meta'da izin şirket hesabına bağlı, kişi oradaki uygulama listesinden kaldırır. */
export async function izniBirak(p: Dogrudan, gizli: string) {
  if (p === "youtube") await iste("https://oauth2.googleapis.com/revoke", { govde: { token: gizli } }).catch(() => {});
}

/** Meta'nın "izin kaldırıldı" ve "verimi sil" bildirimindeki kimlik. İmza tutmazsa null. */
export function metaKimligi(istek: unknown): string | null {
  const gizli = process.env.INSTAGRAM_GIZLI, [imza, veri] = typeof istek === "string" ? istek.split(".") : [];
  if (!gizli || !imza || !veri) return null;
  const a = Buffer.from(imza, "base64url"), b = createHmac("sha256", gizli).update(veri).digest();
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const id = JSON.parse(Buffer.from(veri, "base64url").toString("utf8")).user_id;
    return id ? String(id) : null;
  } catch { return null; }
}
