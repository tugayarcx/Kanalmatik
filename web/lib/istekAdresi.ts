import "server-only";
import { headers } from "next/headers";
import { siteAdresi } from "./ayar";

/** Ziyaretçinin o an kullandığı adres. Giriş çerezi yalnız o adreste geçerli, bu yüzden posta ve Google dönüşü
 *  hep aynı adrese gelmeli. Supabase, izin listesinde olmayan adrese yönlendirmez. */
export async function istekAdresi() {
  const h = await headers();
  const ev = h.get("x-forwarded-host") || h.get("host");
  if (!ev) return siteAdresi();
  return `${/^localhost(:\d+)?$/.test(ev) ? "http" : "https"}://${ev}`;
}
