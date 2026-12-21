import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function anahtar() {
  const k = Buffer.from(process.env.KANALMATIK_SIFRE_ANAHTARI || "", "base64");
  if (k.length !== 32) throw new Error("KANALMATIK_SIFRE_ANAHTARI 32 baytlık base64 olmalı");
  return k;
}

/** AES-256-GCM: "v1.<iv>.<etiket>.<veri>" (base64url) */
export function sifrele(acik: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", anahtar(), iv);
  const veri = Buffer.concat([c.update(acik, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), veri.toString("base64url")].join(".");
}

export function coz(kapali: string) {
  const [s, iv, etiket, veri] = kapali.split(".");
  if (s !== "v1") throw new Error("bilinmeyen şifre sürümü");
  const d = createDecipheriv("aes-256-gcm", anahtar(), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(etiket, "base64url"));
  return Buffer.concat([d.update(Buffer.from(veri, "base64url")), d.final()]).toString("utf8");
}

export const ozet = (metin: string) => createHash("sha256").update(metin).digest("hex");

/** Claude/API için yeni kişisel anahtar: km_<48 hex> */
export function yeniApiAnahtari() {
  const acik = "km_" + randomBytes(24).toString("hex");
  return { acik, onek: acik.slice(0, 9), ozet: ozet(acik) };
}
