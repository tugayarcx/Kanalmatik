import { redirect } from "next/navigation";
import { Bos, MarkaCipleri, Nokta } from "@/components/bugun/Parcalar";
import { bugunVerisi, type Kutu } from "@/lib/bugun";
import { alanliOturum } from "@/lib/oturum";

const EK: Record<Kutu["tur"], string> = { plan: "", bekliyor: "olur bekliyor", verildi: "olur verdin", duzeltmede: "düzeltmede", bos: "" };

/** Bütün markaların haftası tek tabloda: takvimdekiler, olur bekleyenlerin ayrılan yeri ve boş saatler. */
export default async function Hafta({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const o = await alanliOturum();
  if (!o.profil?.yonetici) redirect("/panel/takvim");
  const v = await bugunVerisi((await searchParams).m);
  if (!v.var) return <Bos />;
  return (
    <div className="bg">
      <header className="baslik"><div><h1>Bu hafta</h1><p className="soluk">Saatler İstanbul saati. Aynı videonun dilleri tek kutuda.</p></div></header>
      <MarkaCipleri v={v} yol="/panel/hafta" />
      <ul className="hf-acik" aria-label="Renklerin anlamı"><li><i />Takvimde</li><li><i className="bekliyor" />Olurunu bekliyor, yeri ayrıldı</li><li><i className="verildi" />Olur verdin, planlanıyor</li><li><i className="bos" />Boş saat</li></ul>
      <div className="bg-kaydir">
        <div className="hf" role="table" aria-label="Haftalık takvim" style={{ gridTemplateColumns: `124px repeat(${v.gunler.length}, minmax(138px, 1fr))` }}>
          <div role="row" className="hf-sira">
            <span role="columnheader" />
            {v.gunler.map((g) => <span key={g.iso} role="columnheader" className="hf-gun">{g.gun} <small>{g.hafta}</small>{g.bugun && <em>bugün</em>}</span>)}
          </div>
          {v.markalar.map((m, i) => (
            <div role="row" className="hf-sira" key={m.id}>
              <span role="rowheader" className="hf-marka"><b><Nokta renk={m.renk} />{m.ad}</b><small className={m.gun <= 3 ? "bg-kotu" : "soluk"}>{m.gun} dolu gün</small></span>
              {v.hafta[i].hucreler.map((h, j) => (
                <div role="cell" key={j} className={"hf-hucre" + (j === 0 ? " bugun" : "")}>
                  {h.length ? h.map((k, n) => <div key={n} className={"hf-kutu " + k.tur}><span>{k.ad}</span><small>{k.etiket}{EK[k.tur] && <> · <em>{EK[k.tur]}</em></>}</small></div>) : <small className="hf-yok">plan yok</small>}
                </div>))}
            </div>))}
        </div>
      </div>
    </div>
  );
}
