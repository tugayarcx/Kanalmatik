import { sirayiIsle } from "@/lib/yayin";

export const runtime = "nodejs";
export const maxDuration = 300;

// Vercel Cron, 5 dakikada bir: doğrudan bağlı hesaplarda saati gelen paylaşımları çıkarır.
export async function GET(istek: Request) {
  if (!process.env.CRON_SECRET || istek.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("yetki yok", { status: 401 });
  return Response.json(await sirayiIsle());
}
