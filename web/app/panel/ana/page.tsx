import Link from "next/link";
import { AnaBaslik } from "@/components/olur/AnaBaslik";
import { Bekleyenler, Mudur, VideoSirasi } from "@/components/olur/AnaEkran";
import { Bant } from "@/components/olur/Bant";
import { IlkEkran } from "@/components/olur/IlkEkran";
import { Tazeleniyor } from "@/components/Tazeleniyor";
import { hakYazisi, kalanHak } from "@/lib/istek";
import { olurVerisi } from "@/lib/olur";
import { alanliOturum } from "@/lib/oturum";

export const maxDuration = 60; // arka plandaki eşitleme için

/** Herkesin ana ekranı: kendi markalarının üretim bandı. Platform yöneticisi ajans ekranıyla açılır, buraya menüden gelir. */
export default async function AnaSayfa() {
  const o = await alanliOturum(), [v, kalan] = await Promise.all([olurVerisi(o), o.profil?.yonetici ? null : kalanHak(o.kullanici.id)]);
  const gunler = v.gunler.length > 0 && <section className="ob-bolum"><h2>Kaç gün hazır</h2>
    <ul className="gunler">{v.gunler.map((g) => (
      <li key={g.id} className={g.gun <= 3 ? "az" : undefined}><b>{g.ad}</b>
        <span role="img" aria-label={`${g.gun} gün hazır`}>{Array.from({ length: 7 }, (_, i) => <i key={i} className={i < g.gun ? "dolu" : undefined} />)}</span><em>{g.gun} gün</em></li>))}</ul></section>;
  if (!v.kartlar.length && !v.videolar.length) return <IlkEkran hesapVar={v.hesapVar}>{gunler && <div className="ana-iki">{gunler}</div>}</IlkEkran>;
  const yeni = (
    <section className="ob-bolum"><h2>Yeni video</h2>
      <div className="mudur"><p>{kalan !== 0 && "Aklındaki videoyu birkaç cümleyle yaz. "}{kalan != null && hakYazisi(kalan)}</p>{kalan !== 0 && <Link className="ob-ikincil" href="/panel/istekler">Video iste</Link>}</div>
    </section>);
  return (
    <div className="ana-ekran">
      <div className="ana-ust">
        {v.kartlar.length ? <Bant kartlar={v.kartlar} durak={v.durak} siradaki={v.siradaki} /> : <Bant />}
        <div className="ana-sag"><AnaBaslik v={v} />{v.tazeleniyor && <Tazeleniyor />}<Bekleyenler v={v} /></div>
      </div>
      <VideoSirasi v={v} />
      <div className="ana-iki">
        {gunler}
        {v.mudur ? <Mudur m={v.mudur} /> : yeni}
      </div>
    </div>
  );
}
