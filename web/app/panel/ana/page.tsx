import Link from "next/link";
import { AnaBaslik } from "@/components/olur/AnaBaslik";
import { Bekleyenler, Mudur, VideoSirasi } from "@/components/olur/AnaEkran";
import { Bant } from "@/components/olur/Bant";
import { Tazeleniyor } from "@/components/Tazeleniyor";
import { olurVerisi } from "@/lib/olur";
import { alanliOturum } from "@/lib/oturum";

export const maxDuration = 60; // arka plandaki eşitleme için

/** Herkesin ana ekranı: kendi markalarının üretim bandı. Platform yöneticisi ajans ekranıyla açılır, buraya menüden gelir. */
export default async function AnaSayfa() {
  const v = await olurVerisi(await alanliOturum());
  if (!v.hesapVar && !v.toplam)
    return (
      <section className="bos-sayfa">
        <h1>Bant boş</h1>
        <p className="soluk">Hesaplarını bağla ya da ilk videonu iste, burada görünsün.</p>
        <div className="satir"><Link className="dugme" href="/panel/istekler">Video iste</Link><Link className="dugme ikincil" href="/panel/baglantilar">Hesapları bağla</Link></div>
      </section>
    );
  const yeni = (
    <section className="ob-bolum"><h2>Yeni video</h2>
      <div className="mudur"><p>Aklındaki videoyu birkaç cümleyle yaz. Onaylanınca banda girer.</p><Link className="ob-ikincil" href="/panel/istekler">Video iste</Link></div>
    </section>);
  return (
    <div className="ana-ekran">
      <div className="ana-ust">
        <Bant v={v} />
        <div className="ana-sag"><AnaBaslik v={v} />{v.tazeleniyor && <Tazeleniyor />}<Bekleyenler v={v} /></div>
      </div>
      <VideoSirasi v={v} />
      <div className="ana-iki">
        {v.gunler.length > 0 && <section className="ob-bolum"><h2>Kaç gün hazır</h2>
          <ul className="gunler">{v.gunler.map((g) => (
            <li key={g.id} className={g.gun <= 3 ? "az" : undefined}><b>{g.ad}</b>
              <span role="img" aria-label={`${g.gun} gün hazır`}>{Array.from({ length: 7 }, (_, i) => <i key={i} className={i < g.gun ? "dolu" : undefined} />)}</span><em>{g.gun} gün</em></li>))}</ul></section>}
        {v.mudur ? <Mudur m={v.mudur} /> : yeni}
      </div>
    </div>
  );
}
