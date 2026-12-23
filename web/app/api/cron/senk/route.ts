import { yoneticiIstemci } from "@/lib/supabase/admin";
import { baglantiyiSenkronizeEt } from "@/lib/senk";

export const runtime = "nodejs";
export const maxDuration = 300;

// Vercel Cron: bütün bağlantıları eşitler (panel açılınca da 10 dakikadan eskiyse kendiliğinden eşitlenir).
export async function GET(istek: Request) {
  if (!process.env.CRON_SECRET || istek.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("yetki yok", { status: 401 });
  const { data } = await yoneticiIstemci().from("baglantilar").select("id");
  const r = await Promise.allSettled((data || []).map((b) => baglantiyiSenkronizeEt(b.id)));
  return Response.json({ toplam: r.length, hata: r.filter((x) => x.status === "rejected").length });
}
