import "server-only";
import { z } from "zod";
import { ADIM_TURLERI, type Adim } from "./adimTipleri";
import { DURAKLAR } from "./bantYolu";
import type { oturum } from "./oturum";

export const URETIM_ADIMI = "uretim_adimi";
export const DURAK_ADLARI = DURAKLAR.map(([d]) => d) as [(typeof DURAKLAR)[number][0], ...(typeof DURAKLAR)[number][0][]];
const sema = z.object({ id: z.string(), durak: z.enum(DURAK_ADLARI), adim: z.enum(ADIM_TURLERI), metin: z.string() });

/** Alandaki isteklerin kayıtlı üretim adımları, eskiden yeniye. `notlar`: istenen düzeltmenin metni de okunabilir mi. */
export async function adimlariOku(db: Awaited<ReturnType<typeof oturum>>["db"], alan: string, notlar: boolean, saat: (t: string) => string) {
  const { data, error } = await db.from("olaylar").select("tur, detay, zaman").eq("calisma_alani", alan).in("tur", [URETIM_ADIMI, "duzeltme_istendi", "yayin_onaylandi"]).order("zaman", { ascending: false }).limit(300);
  if (error) console.error("üretim adımları okunamadı", error.message);
  const m = new Map<string, Adim[]>();
  for (const o of [...(data ?? [])].sort((a, b) => Date.parse(a.zaman) - Date.parse(b.zaman))) {
    const d = (o.detay ?? {}) as Record<string, unknown>;
    let id: string, a: Adim;
    if (o.tur === URETIM_ADIMI) {
      const s = sema.safeParse(d);
      if (!s.success) continue;
      id = s.data.id;
      a = { asama: DURAK_ADLARI.indexOf(s.data.durak) + 1, tur: s.data.adim, metin: s.data.metin };
    } else {
      if (typeof d.id !== "string") continue;
      id = d.id;
      a = o.tur === "yayin_onaylandi" ? { asama: 5, tur: "karar", metin: "Olur verildi." }
        : { asama: 5, tur: "duzeltme", metin: notlar && typeof d.not === "string" ? `Düzeltme istendi: “${d.not}”` : "Düzeltme istendi." };
    }
    m.set(id, [...(m.get(id) ?? []), { ...a, zaman: saat(o.zaman) }]);
  }
  return m;
}
