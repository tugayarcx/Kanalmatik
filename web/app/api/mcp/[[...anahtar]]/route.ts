import { ajanAlanDogrula, anahtarDogrula, mcpSunucusu } from "@/lib/mcp";

export const runtime = "nodejs";
export const maxDuration = 60;

// Claude bağlantısı: /api/mcp (Authorization: Bearer km_…) ya da /api/mcp/km_… (header eklenemeyen istemciler için).
// X-Kanalmatik-Anahtar: km_… aynı işi görür ve Authorization'dan önce gelir: Authorization'ı /api/ajan anahtarıyla dolu istemciler için.
// X-Kanalmatik-Alan: <alan kimliği> varsa Authorization'daki ajan anahtarı o alanda planlama yapabilir (yalnız izin verilen alanlarda, silme yok).
async function isle(istek: Request, { params }: { params: Promise<{ anahtar?: string[] }> }) {
  const { anahtar } = await params;
  const baslik = istek.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const alan = istek.headers.get("x-kanalmatik-alan")?.trim();
  const b = alan ? await ajanAlanDogrula(istek, alan) : await anahtarDogrula(anahtar?.[0] || istek.headers.get("x-kanalmatik-anahtar")?.trim() || baslik);
  if (!b) {
    return new Response(JSON.stringify({ error: "Geçersiz ya da iptal edilmiş Kanalmatik anahtarı. Panelde Claude sayfasından yeni anahtar üretin." }), {
      status: 401, headers: { "Content-Type": "application/json" },
    });
  }
  return mcpSunucusu(b)(istek);
}

export { isle as GET, isle as POST, isle as DELETE };
