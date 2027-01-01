import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // İstek formundaki en çok 4 fotoğraf (tarayıcıda küçültülür) tek gönderimde gelir; Vercel'in sınırı 4,5 MB.
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
};
export default config;
