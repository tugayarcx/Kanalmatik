import { EylemFormu, Gonder } from "@/components/Form";
import { Konular, konuOzeti } from "@/components/Konular";
import { uretimOturumu } from "@/lib/oturum";
import { konuEkle, konuKaldir, konuSec } from "../uretimEylemleri";

export default async function KonularSayfasi() {
  const { d, profil } = await uretimOturumu();
  return (
    <>
      <header className="baslik"><div><h1>Konular</h1><p className="soluk">{konuOzeti(d)}</p></div></header>
      {profil?.yonetici && (
        <section className="kart yigin"><h2>Kendi konunu ekle</h2>
          <EylemFormu eylem={konuEkle} dugme="Konuyu ekle">
            <label>Konu<input type="text" name="konu" required maxLength={200} placeholder="ör. Dans vebası, Strazburg 1518" /></label>
          </EylemFormu>
          {d.secim.ozel.map((t) => (
            <form key={t} action={konuKaldir} className="satir"><input type="hidden" name="konu" value={t} /><span>{t}</span><Gonder sinif="dugme ikincil">Kaldır</Gonder></form>))}
          <p className="soluk kucuk">Ajan yeni konuyu önce iki kaynakla doğrular, sonra havuza alır.</p>
        </section>)}
      <Konular d={d} dugmeler={profil?.yonetici ? (k) => ([["hemen", "Sıradaki turda üret", "Üretimden vazgeç"], ["one", "Öne al", "Öne almayı kaldır"], ["atla", "Atla", "Atlamayı kaldır"]] as const).map(([tur, ad, geri]) => {
        const secili = d.secim[tur].includes(k.id);
        return <form key={tur} action={konuSec}><input type="hidden" name="id" value={k.id} /><input type="hidden" name="tur" value={secili ? "" : tur} /><Gonder sinif={"dugme" + (tur === "hemen" && !secili ? "" : " ikincil")}>{secili ? geri : ad}</Gonder></form>;
      }) : undefined} />
    </>
  );
}
