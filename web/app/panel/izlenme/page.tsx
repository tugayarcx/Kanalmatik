import { redirect } from "next/navigation";
import { Artis, Bos, MarkaCipleri, Nokta } from "@/components/bugun/Parcalar";
import { bin, bugunVerisi } from "@/lib/bugun";
import { alanliOturum } from "@/lib/oturum";

/** Hesap hesap izlenme: toplam, dünden beri artış ve her hesabın en çok izlenen videosu. */
export default async function Izlenme({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const o = await alanliOturum();
  if (!o.profil?.yonetici) redirect("/panel");
  const v = await bugunVerisi((await searchParams).m);
  if (!v.var) return <Bos />;
  return (
    <div className="bg">
      <header className="baslik"><div><h1>İzlenme</h1><p className="soluk">{bin(v.izlenme.toplam)} toplam{v.izlenme.artis != null && <>, dünden beri <span className="bg-arti">+{bin(v.izlenme.artis)}</span></>}. {v.izlenme.okundu && `Ölçüm: ${v.izlenme.okundu}.`}</p></div></header>
      <MarkaCipleri v={v} yol="/panel/izlenme" />
      {v.markalar.map((m) => { const l = v.hesaplar.filter((h) => h.m === m.id); return l.length > 0 && (
        <section className="bg-kart" key={m.id}>
          <div className="bg-bas"><h2><Nokta renk={m.renk} />{m.ad}</h2><span className="soluk kucuk">{bin(l.reduce((t, h) => t + h.n, 0))} izlenme</span></div>
          <div className="bg-kaydir">
            <table className="bg-tablo iz">
              <thead><tr><th scope="col">Hesap</th><th scope="col">İzlenme</th><th scope="col">Video</th><th scope="col">Takipçi</th><th scope="col">En çok izlenen</th></tr></thead>
              <tbody>{l.map((h, i) => (
                <tr key={i}>
                  <th scope="row">{h.yer} · {h.dil}<small className="soluk">@{h.hesap}</small></th>
                  <td>{h.n === 0 && h.video > 0 ? <span className="bg-kotu">0</span> : bin(h.n)} <Artis n={h.artis} /></td>
                  <td>{h.video}</td><td>{bin(h.takipci)}</td>
                  <td>{h.en ? <>{h.en.ad} <small className="soluk">· {bin(h.en.n)}</small></> : <span className="soluk">yok</span>}</td>
                </tr>))}</tbody>
            </table>
          </div>
        </section>); })}
    </div>
  );
}
