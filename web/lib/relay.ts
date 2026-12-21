import "server-only";

// Relay paylaşım paneli API'si (https://relay-panel-two.vercel.app/relay-claude.md).
// Saatler her zaman İstanbul saatidir: "YYYY-MM-DD HH:mm".
export const RELAY_ADRES = process.env.RELAY_ADRES || "https://relay-panel-two.vercel.app";

export type RelayDil = { lang: string; instagram?: string | null; youtube?: string | null; tiktok?: string | null };
export type RelayKanal = { name: string; languages: RelayDil[] };
export type RelayPlatform = { platform: "instagram" | "youtube" | "tiktok"; status: string; url?: string | null; error?: string | null };
export type RelayPaylasim = { dropId: string; title: string; channel: string; lang: string; at: string; platforms: RelayPlatform[] };

export class RelayHatasi extends Error {
  constructor(public durum: number, mesaj: string) {
    super(mesaj);
  }
}

export async function relay<T = any>(anahtar: string, yol: string, govde?: unknown, metod?: string): Promise<T> {
  const r = await fetch(RELAY_ADRES + yol, {
    method: metod || (govde !== undefined ? "POST" : "GET"),
    headers: { Authorization: "Bearer " + anahtar, ...(govde !== undefined ? { "Content-Type": "application/json" } : {}) },
    body: govde !== undefined ? JSON.stringify(govde) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const metin = await r.text();
  let veri: any;
  try {
    veri = JSON.parse(metin);
  } catch {
    veri = { ok: false, error: metin.slice(0, 200) };
  }
  if (!r.ok || veri?.ok === false) throw new RelayHatasi(r.status, veri?.error || `Relay HTTP ${r.status}`);
  return veri as T;
}

export const kanallar = (k: string) => relay<{ channels: RelayKanal[] }>(k, "/api/v1/channels").then((v) => v.channels);
export const paylasimlar = (k: string, gun = 14) => relay<{ posts: RelayPaylasim[] }>(k, `/api/v1/posts?days=${gun}`).then((v) => v.posts);

/** "2026-12-21 20:00" ya da "2026-12-21T20:00" (İstanbul, UTC+3) -> Date */
export function istanbuldan(at: string) {
  return new Date(`${at.slice(0, 10)}T${at.slice(11, 16)}:00+03:00`);
}
