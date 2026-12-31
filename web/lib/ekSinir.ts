/** İsteğe eklenebileceklerin sınırları; form da sunucu da aynısını kullanır. Fotoğraflar tek gönderimde gider: toplamı Vercel'in 4,5 MB sınırının altında kalmalı. */
export const EN_COK_FOTO = 4, EN_COK_LINK = 3, EN_COK_METIN = 20000, FOTO_BAYT = 950_000;

/** "instagram.com/reel/x" ya da tam adres → https adresi. Anlaşılmazsa null. */
export function linkDuzelt(ham: string) {
  const s = ham.trim();
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) ? s : "https://" + s);
    return /^https?:$/.test(u.protocol) && /\.[a-z\d-]{2,}$/i.test(u.hostname) && !u.username && !u.password && !/\s/.test(s) && u.href.length <= 500 ? u.href : null;
  } catch { return null; }
}
