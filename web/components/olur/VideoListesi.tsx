"use client";
import { useState } from "react";
import { DURUM_ADI, type OlurVideo } from "@/lib/olurTipleri";
import { useIzle, VideoKarti } from "./Izle";

const SIRA = ["bekliyor", "verildi", "duzeltmede", "sirada", "yayinda", "sorun"] as const;

/** `ilk`: açılışta seçili süzgeç. */
export function VideoListesi({ videolar, ilk = null }: { videolar: OlurVideo[]; ilk?: OlurVideo["durum"] | null }) {
  const [suz, setSuz] = useState<OlurVideo["durum"] | null>(ilk), [ac, izle] = useIzle();
  const say = (d: OlurVideo["durum"]) => videolar.filter((v) => v.durum === d).length;
  const cip = (d: OlurVideo["durum"] | null, ad: string, n: number) => <button key={d ?? "tum"} type="button" aria-pressed={suz === d} onClick={() => setSuz(d)}>{ad} {n}</button>;
  const l = videolar.filter((v) => !suz || v.durum === suz);
  return (
    <>
      <div className="cipler" role="group" aria-label="Duruma göre süz">{cip(null, "Tümü", videolar.length)}{SIRA.filter(say).map((d) => cip(d, DURUM_ADI[d], say(d)))}</div>
      {l.length ? <div className="video-izgara">{l.map((v) => <VideoKarti key={v.id} v={v} ac={ac} />)}</div> : <p className="ob-bos">Burada henüz video yok.</p>}
      {izle}
    </>
  );
}
