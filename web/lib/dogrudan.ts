import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { OLUR } from "./adres";

/** Instagram ve YouTube'a doğrudan bağlantı: kişi platformun kendi giriş sayfasında izin verir, şifresini görmeyiz. */
export const DOGRUDAN = ["instagram", "youtube"] as const;
export type Dogrudan = (typeof DOGRUDAN)[number];
export const dogrudanMi = (x: unknown): x is Dogrudan => DOGRUDAN.includes(x as Dogrudan);

/** İzin geri alınmış ya da süresi dolmuş: kişi yeniden bağlamalı. */
export class IzinDustu extends Error {}
/** Kişinin düzeltebileceği bağlama sorunu. `kod` Bağlantılar sayfasındaki açıklamayı seçer. */
export class BaglamaHatasi extends Error {
  constructor(public kod: "izin" | "kanal") { super(kod); }
}

const GIZLI = {
  instagram: () => ({ kimlik: process.env.INSTAGRAM_KIMLIK, gizli: process.env.INSTAGRAM_GIZLI, acik: process.env.INSTAGRAM_ACIK }),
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

const IG_IZIN = ["instagram_business_basic", "instagram_business_content_publish"];
const YT_IZIN = ["https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/youtube.upload"];

export function girisAdresi(p: Dogrudan, durum: string) {
  const ortak = { client_id: ayar(p).kimlik, redirect_uri: donus(p), response_type: "code", state: durum };
  return p === "instagram"
    ? "https://www.instagram.com/oauth/authorize?" + new URLSearchParams({ ...ortak, scope: IG_IZIN.join(","), force_reauth: "true" })
    : "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ ...ortak, scope: YT_IZIN.join(" "), access_type: "offline", prompt: "consent select_account" });
}

async function iste(adres: string, o: { govde?: Record<string, string>; jeton?: string } = {}): Promise<any> {
  const r = await fetch(adres, {
    method: o.govde ? "POST" : "GET",
    headers: o.jeton ? { Authorization: "Bearer " + o.jeton } : {},
    body: o.govde && new URLSearchParams(o.govde),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const v: any = await r.json().catch(() => null);
  if (r.ok && v && !v.error) return v;
  // Instagram 190: jeton geçersiz. Google invalid_grant: izin geri alınmış.
  if (v?.error?.code === 190 || v?.error === "invalid_grant") throw new IzinDustu();
  throw new Error(`HTTP ${r.status} ${String(v?.error?.message ?? v?.error_message ?? v?.error_description ?? "").slice(0, 160)}`.trim());
}
/** Instagram bazı cevapları {data:[…]} içinde, bazılarını düz verir. */
const tek = (v: any) => (Array.isArray(v?.data) ? v.data[0] : v) ?? {};

const IG = "https://graph.instagram.com";
const IG_API = IG + "/v26.0";
const YT = "https://www.googleapis.com/youtube/v3";
const GUN = 86_400_000;
const bitisi = (saniye: unknown) => new Date(Date.now() + (Number(saniye) || 60 * 86_400) * 1000).toISOString();

type Izin = { gizli: string; bitis: string | null };
export type Baglanan = Izin & { kimlik: string; uygulamaKimlik: string | null; ad: string };
export type Yayin = { kimlik: string; baslik: string; zaman: Date; url: string };

const igProfil = async (jeton: string) => tek(await iste(`${IG_API}/me?` + new URLSearchParams({ fields: "id,user_id,username", access_token: jeton })));

async function ytJeton(yenileme: string): Promise<string> {
  const { kimlik, gizli } = ayar("youtube");
  return (await iste("https://oauth2.googleapis.com/token", { govde: { client_id: kimlik, client_secret: gizli, grant_type: "refresh_token", refresh_token: yenileme } })).access_token;
}
async function ytKanal(jeton: string) {
  const k = (await iste(`${YT}/channels?part=snippet,contentDetails&mine=true`, { jeton })).items?.[0];
  return k && { kimlik: k.id as string, ad: (k.snippet.customUrl || k.snippet.title) as string, yuklenenler: k.contentDetails.relatedPlaylists.uploads as string };
}

/** Giriş sayfasından dönen tek kullanımlık kodu kalıcı izne çevirir. */
export async function koduCevir(p: Dogrudan, kod: string): Promise<Baglanan> {
  const { kimlik, gizli } = ayar(p), ortak = { client_id: kimlik, client_secret: gizli, grant_type: "authorization_code", redirect_uri: donus(p), code: kod };
  if (p === "instagram") {
    const kisa = tek(await iste("https://api.instagram.com/oauth/access_token", { govde: ortak }));
    const verilen = [kisa.permissions ?? []].flat().join(",");
    if (!IG_IZIN.every((x) => verilen.includes(x))) throw new BaglamaHatasi("izin");
    const uzun = await iste(`${IG}/access_token?` + new URLSearchParams({ grant_type: "ig_exchange_token", client_secret: gizli, access_token: kisa.access_token }));
    const ben = await igProfil(uzun.access_token);
    return { gizli: uzun.access_token, bitis: bitisi(uzun.expires_in), kimlik: String(ben.user_id), uygulamaKimlik: ben.id ? String(ben.id) : null, ad: "@" + ben.username };
  }
  const j = await iste("https://oauth2.googleapis.com/token", { govde: ortak });
  const verilen = String(j.scope ?? "").split(" ");
  if (!j.refresh_token || !YT_IZIN.every((x) => verilen.includes(x))) throw new BaglamaHatasi("izin");
  const k = await ytKanal(j.access_token);
  if (!k) throw new BaglamaHatasi("kanal");
  return { gizli: j.refresh_token, bitis: null, kimlik: k.kimlik, uygulamaKimlik: null, ad: k.ad };
}

/** Hesabın güncel adını ve son `gun` günde çıkan videolarını okur. Instagram izninin bitmesine 30 günden az kaldıysa yeniler. */
export async function hesabiOku(p: Dogrudan, izin: Izin, gun: number): Promise<Izin & { ad: string; yayinlar: Yayin[] }> {
  const sinir = Date.now() - gun * GUN, yeni = (y: Yayin) => y.zaman.getTime() >= sinir;
  if (p === "instagram") {
    let { gizli, bitis } = izin;
    if (bitis && new Date(bitis).getTime() - Date.now() < 30 * GUN) {
      const t = await iste(`${IG}/refresh_access_token?` + new URLSearchParams({ grant_type: "ig_refresh_token", access_token: gizli }));
      gizli = t.access_token; bitis = bitisi(t.expires_in);
    }
    const [ben, m] = await Promise.all([
      igProfil(gizli),
      iste(`${IG_API}/me/media?` + new URLSearchParams({ fields: "id,caption,permalink,timestamp,media_product_type", limit: "50", access_token: gizli })),
    ]);
    const yayinlar = (m.data ?? []).filter((x: any) => x.media_product_type === "REELS")
      .map((x: any): Yayin => ({ kimlik: x.id, baslik: String(x.caption ?? "").split("\n")[0].slice(0, 120) || "Reels", zaman: new Date(x.timestamp), url: x.permalink })).filter(yeni);
    return { gizli, bitis, ad: "@" + ben.username, yayinlar };
  }
  const jeton = await ytJeton(izin.gizli), k = await ytKanal(jeton);
  if (!k) throw new IzinDustu();
  // Hiç videosu olmayan kanalın listesi 404 döner.
  const l = await iste(`${YT}/playlistItems?` + new URLSearchParams({ part: "snippet,contentDetails,status", playlistId: k.yuklenenler, maxResults: "50" }), { jeton })
    .catch((e) => { if (String(e.message).startsWith("HTTP 404")) return { items: [] }; throw e; });
  const yayinlar = (l.items ?? []).filter((x: any) => x.status?.privacyStatus === "public" && x.contentDetails.videoPublishedAt)
    .map((x: any): Yayin => ({ kimlik: x.contentDetails.videoId, baslik: String(x.snippet.title).slice(0, 120), zaman: new Date(x.contentDetails.videoPublishedAt), url: `https://www.youtube.com/watch?v=${x.contentDetails.videoId}` })).filter(yeni);
  return { ...izin, ad: k.ad, yayinlar };
}

/** Kaldırılan bağlantının iznini platformda da kapatır. Instagram'ın bunun için adresi yok, kişi kendi ayarından kaldırır. */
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
