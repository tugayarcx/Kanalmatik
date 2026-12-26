import { uretimDurumu } from "@/lib/uretim";

export const dynamic = "force-dynamic";

/** Üretim ajanı her turda burayı okur: seçimler, kurallar ve bekleyen revizeler. Yalnız okuma; adres alanın rastgele kimliğini içerir. */
export async function GET(_: Request, { params }: { params: Promise<{ alan: string }> }) {
  const { alan } = await params;
  const d = /^[0-9a-f-]{36}$/.test(alan) ? await uretimDurumu(alan) : null;
  if (!d) return Response.json({ hata: "Bulunamadı" }, { status: 404 });
  return Response.json({ secim: d.secim, ayar: d.ayar, bekleyen_revizeler: d.revizeler.filter((r) => !r.yapildi) }, { headers: { "cache-control": "no-store" } });
}
