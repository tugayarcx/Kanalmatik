import Link from "next/link";
import { redirect } from "next/navigation";
import { OnaySirasi } from "@/components/bugun/OnaySirasi";
import { Artis, Bos, GunPili, MarkaCipleri, Nokta } from "@/components/bugun/Parcalar";
import { Mudur } from "@/components/olur/AnaEkran";
import { bin, bugunVerisi } from "@/lib/bugun";
import { iyelik, olurVerisi } from "@/lib/olur";
import { alanliOturum } from "@/lib/oturum";

export const maxDuration = 60; // arka plandaki eşitleme için

/** Platform yöneticisinin açılış ekranı: senden beklenen, dikkat isteyen, bugün çıkan ve marka marka durum tek sayfada. */
export default async function Bugun({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const o = await alanliOturum();
  if (!o.profil?.yonetici) redirect("/panel");
  const [v, olur] = await Promise.all([bugunVerisi((await searchParams).m), olurVerisi(o)]);
  if (!v.var) return <Bos />;
  const benim = <T extends { karar?: { tur: string; m?: string } }>(l: T[]) => l.filter((x) => !v.secili || (x.karar?.tur === "ajans" && x.karar.m === v.secili));
  const bekleyen = benim(olur.bekleyen), duzeltmede = benim(olur.duzeltmede), n = bekleyen.length, renk = new Map(v.tumMarkalar.map((m) => [m.id, m.renk]));
  const yakin = bekleyen.find((x) => x.karar?.tur === "ajans");
  const sayfa = (yol: string) => v.secili ? `${yol}?m=${v.secili}` : yol;
  return (
    <div className="bg">
      <div className="bg-ust">
        <header className="bg-baslik">
          <p className="soluk kucuk">{v.tarih}{v.kayit && <> · kayıt {v.kayit}</>}</p>
          <h1>{n ? `${n} video olurunu bekliyor.` : "Olurunu bekleyen video yok."} <span>{v.yayinBugun ? `Bugün ${v.yayinBugun} paylaşım çıkıyor${v.bosBugun ? `, ${v.bosBugun} saat boş` : ""}.` : "Bugün için planlı paylaşım yok."}</span></h1>
          <MarkaCipleri v={v} yol="/panel/bugun" />
        </header>
        {olur.mudur && <div className="bg-mudur"><Mudur m={olur.mudur} /></div>}
      </div>

      <dl className="bg-sayilar">
        <div className={n ? "olur" : undefined}><dt>Olurunu bekleyen</dt><dd>{n}</dd><small>{yakin ? `en yakını ${yakin.yer}` : n ? "gün seçilmedi" : "sıra boş"}</small></div>
        <div><dt>Bugün çıkan</dt><dd>{v.yayinBugun}</dd><small>{v.cikan ? `${iyelik(v.cikan)} çıktı` : "henüz çıkan yok"}{v.bosBugun ? `, ${v.bosBugun} saat boş` : ""}</small></div>
        <div><dt>Toplam izlenme</dt><dd>{bin(v.izlenme.toplam)}</dd><small>{v.izlenme.artis != null && <><span className="bg-arti">+{bin(v.izlenme.artis)}</span> dünden beri</>}</small></div>
        {v.kredi && <div><dt>Görüntü kredisi</dt><dd>{bin(v.kredi.goruntu)}</dd><small>okundu: {v.kredi.goruntuOkundu}</small></div>}
        {v.kredi && <div className={v.kredi.sesToplam && v.kredi.ses / v.kredi.sesToplam < 0.05 ? "az" : undefined}><dt>Ses kredisi</dt><dd>{bin(v.kredi.ses)}</dd><small>{v.kredi.yenilenme ? `yenilenme: ${v.kredi.yenilenme}` : `okundu: ${v.kredi.sesOkundu}`}</small></div>}
      </dl>

      {v.dikkat.length > 0 && <section className="bg-dikkat" aria-label="Dikkat isteyenler">
        {v.dikkat.map((d) => <div key={d.baslik} className={d.tur}><b>{d.baslik}</b><p>{d.aciklama}</p><Link href={sayfa(d.yol)}>{d.bag}</Link></div>)}
      </section>}

      <div className="bg-iki">
        <OnaySirasi bekleyen={bekleyen} duzeltmede={duzeltmede} />
        <section className="bg-kart bg-akis">
          <div className="bg-bas"><h2>Bugün çıkanlar</h2><Link href={sayfa("/panel/hafta")}>Haftayı gör</Link></div>
          {!v.akis.length && <p className="ob-bos">Bugün için planlı paylaşım yok.</p>}
          <ol>{v.akis.map((a, i) => a.ad
            ? <li key={i} className={a.cikti ? "cikti" : undefined}><time>{a.saat}</time><Nokta renk={renk.get(a.m) ?? ""} /><span>{a.ad} <small>· {a.marka}, {a.dil}</small></span>{a.cikti && <em>çıktı</em>}</li>
            : <li key={i} className="bos"><time>{a.saat}</time><span>Boş: {a.marka}, {a.dil}</span></li>)}</ol>
        </section>
      </div>

      <section className="bg-kart">
        <div className="bg-bas"><h2>Markalar</h2><Link href="/panel/hesaplar">Hesap hesap gör</Link></div>
        <div className="bg-kaydir">
          <table className="bg-tablo">
            <thead><tr><th scope="col">Marka</th><th scope="col">Dolu gün</th><th scope="col">Olurunu bekleyen</th><th scope="col">Bugün çıkan</th><th scope="col">Instagram</th><th scope="col">YouTube</th></tr></thead>
            <tbody>{v.markalar.map((m) => (
              <tr key={m.id}>
                <th scope="row"><Link href={`/panel/bugun?m=${m.id}`}><Nokta renk={m.renk} />{m.ad}</Link></th>
                <td><div className="bg-pilhucre"><GunPili gun={m.gun} hedef={m.hedef} /><small className="soluk">{m.hedef ? `hedef ${m.hedef}` : ""}</small></div></td>
                <td className={m.onay ? undefined : "soluk"}>{m.onay || "yok"}</td>
                <td>{m.bugun}</td>
                {[m.ig, m.yt].map((p, i) => <td key={i}>{!p ? <span className="soluk">yok</span> : p.n === 0 && p.video > 0 ? <span className="bg-kotu">0 <small>{p.video} paylaşım</small></span> : <>{bin(p.n)} <Artis n={p.artis} /></>}</td>)}
              </tr>))}</tbody>
          </table>
        </div>
      </section>

      <div className="bg-iki ters">
        {v.kredi && <section className="bg-kart">
          <div className="bg-bas"><h2>Kalan kredi</h2></div>
          <div className="bg-kredi"><div><span>Görüntü</span><b>{bin(v.kredi.goruntu)}</b></div><small className="soluk">Okundu: {v.kredi.goruntuOkundu}</small></div>
          <div className={"bg-kredi" + (v.kredi.sesToplam && v.kredi.ses / v.kredi.sesToplam < 0.05 ? " az" : "")}><div><span>Ses</span><b>{bin(v.kredi.ses)}</b></div>
            {v.kredi.sesToplam ? <i aria-hidden="true"><u style={{ width: `${Math.max(2, Math.min(100, Math.round(v.kredi.ses / v.kredi.sesToplam * 100)))}%` }} /></i> : null}
            <small className="soluk">{v.kredi.sesToplam ? `${bin(v.kredi.sesToplam)} içinden. ` : ""}{v.kredi.yenilenme ? `Yenilenme: ${v.kredi.yenilenme}. ` : ""}Okundu: {v.kredi.sesOkundu}</small></div>
          <p className="soluk kucuk">İki kredi ayrı tutulur, toplanmaz.</p>
        </section>}
        <section className="bg-kart">
          <div className="bg-bas"><h2>En çok izlenenler</h2><Link href={sayfa("/panel/izlenme")}>Kanal kanal gör</Link></div>
          {!v.enCok.length && <p className="ob-bos">İzlenme henüz ölçülmedi.</p>}
          <ol className="bg-encok">{v.enCok.map((e, i) => <li key={i}><Nokta renk={renk.get(e.m) ?? ""} /><span>{e.ad} <small>· {e.yer}</small></span><b>{bin(e.n)}</b></li>)}</ol>
        </section>
      </div>
    </div>
  );
}
