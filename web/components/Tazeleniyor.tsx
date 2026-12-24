"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Relay eşitlemesi arka planda sürerken görünür; bitince sayfa kendini yeniler. */
export function Tazeleniyor() {
  const yonlendirici = useRouter();
  useEffect(() => {
    const sureler = [5, 12, 25, 40].map((s) => setTimeout(() => yonlendirici.refresh(), s * 1000));
    return () => sureler.forEach(clearTimeout);
  }, [yonlendirici]);
  return <span className="soluk kucuk" role="status">Eşitleniyor…</span>;
}
