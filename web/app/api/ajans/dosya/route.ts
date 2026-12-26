import { dosyaAdi, KOVA, SURUM, VIDEO_ID } from "@/lib/ajans";
import { ajanDogrula } from "@/lib/mcp";
import { yoneticiIstemci } from "@/lib/supabase/admin";

const cevapla = (g: object, status = 200) => Response.json(g, { status, headers: { "cache-control": "no-store" } });

/** Onay bekleyen videonun bir parçası ya da kapağı: PUT ?id=…&surum=…&parca=0 (kapak için parca=kapak), gövde dosyanın kendisi. */
export async function PUT(istek: Request) {
  if (!(await ajanDogrula(istek))) return cevapla({ hata: "Yetki yok" }, 401);
  const s = new URL(istek.url).searchParams, id = s.get("id") ?? "", surum = s.get("surum") ?? "", parca = s.get("parca") ?? "";
  if (!VIDEO_ID.test(id) || !SURUM.test(surum) || !/^([0-9]|[1-5][0-9]|kapak)$/.test(parca)) return cevapla({ hata: "Geçersiz dosya adı" }, 400);
  const govde = await istek.arrayBuffer();
  if (!govde.byteLength) return cevapla({ hata: "Dosya boş" }, 400);
  const kapak = parca === "kapak";
  const { error } = await yoneticiIstemci().storage.from(KOVA).upload(dosyaAdi({ id, surum }, kapak ? "kapak" : +parca), govde, { contentType: kapak ? "image/jpeg" : "application/octet-stream", upsert: true });
  return error ? cevapla({ hata: error.message }, 500) : cevapla({ tamam: true });
}
