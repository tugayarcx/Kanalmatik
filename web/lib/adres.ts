// İki adres, tek uygulama. Olur herkese açıktır; ajans yalnız platform yöneticisinin girdiği ayrı adrestedir.
// Listede olmayan her adres Olur sayılır: yanlış ayar ajansı açığa çıkarmaz, en kötü ihtimalle kapatır.

/** Üyelerin adresi (davet linkleri, ajanstan Olur'a geçiş). */
export const OLUR = (process.env.OLUR_ADRES || "https://olur.online").replace(/\/$/, "");

/** Ajansın adresleri, virgülle. Yeni alan adı alınınca AJANS_ADRES değişkenine eklenir, kod değişmez. */
const AJANS_EVLERI = (process.env.AJANS_ADRES || "kanalmatik.vercel.app").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
// Kendi bilgisayarında localhost ajans, 127.0.0.1 Olur'dur.
if (!process.env.VERCEL) AJANS_EVLERI.push("localhost");

export const ajansEvi = (h: Headers) => AJANS_EVLERI.includes((h.get("x-forwarded-host") || h.get("host") || "").toLowerCase().replace(/:\d+$/, ""));
