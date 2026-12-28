import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { ajansEvi } from "@/lib/adres";
import "./globals.css";

const olur: Metadata = {
  title: "Olur",
  description: "Instagram ve YouTube hesaplarınızın videolarını tek ekranda izleyin, ekibinizle paylaşın, Claude'a bağlayın.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
};
const kanalmatik: Metadata = {
  title: "Kanalmatik",
  manifest: "/kanalmatik.webmanifest",
  icons: { icon: "/kanalmatik-192.png", apple: "/kanalmatik-192.png" },
  robots: { index: false, follow: false },
};
export const generateMetadata = async () => (ajansEvi(await headers()) ? kanalmatik : olur);
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function KokDuzen({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400..700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
