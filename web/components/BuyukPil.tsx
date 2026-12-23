"use client";
import { useState } from "react";
import { pilDurumu } from "./Pil";

type Gun = { kisa: string; uzun: string; no: number };

/** Açılış sayfasındaki dokunulabilir pil. Sayım paneldekiyle aynı: bugünden başlayıp ilk boş güne kadar. */
export function BuyukPil({ gunler }: { gunler: Gun[] }) {
  const [dolu, setDolu] = useState([true, true, true, true, true, false, true]);
  const ilkBos = dolu.indexOf(false);
  const hazir = ilkBos < 0 ? dolu.length : ilkBos;
  return (
    <div className={"buyuk " + pilDurumu(hazir, 7)}>
      <div className="govde" role="group" aria-label="Örnek hafta. Bir güne basınca o günün paylaşımı eklenir ya da kalkar.">
        {gunler.map((g, i) => (
          <button key={g.no} type="button" aria-pressed={dolu[i]} aria-label={`${g.no} ${g.uzun}, ${dolu[i] ? "paylaşım hazır" : "boş"}`}
            className={dolu[i] && i > hazir ? "kopuk" : undefined} style={{ animationDelay: `${i * 70}ms` }}
            onClick={() => setDolu((d) => d.map((x, k) => (k === i ? !x : x)))}>
            <b>{g.no}</b><span>{g.kisa}</span>
          </button>
        ))}
      </div>
      <p className="okuma" role="status">
        <b>{hazir} gün hazır.</b>{" "}
        {ilkBos < 0 ? "Bu hafta tamam." : <>{gunler[ilkBos].uzun} boş, doldurmak için üstüne bas.</>}
      </p>
    </div>
  );
}
