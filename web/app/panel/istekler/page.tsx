import Link from "next/link";
import { EylemFormu, Gonder } from "@/components/Form";
import { IstekIcerigi } from "@/components/IstekIcerigi";
import { IsKarti } from "@/components/Istekler";
import { OnayFormu } from "@/components/OnayFormu";
import { DILLER, hakYazisi, IS_SUTUNLARI, kalanHak, krediTopla, type Is } from "@/lib/istek";
import { alanliOturum } from "@/lib/oturum";
import { istekEkle, istekSil } from "../istekEylemleri";

export default async function Istekler() {
  const { db, alan, profil, kullanici, yonetebilir } = await alanliOturum();
  const [{ data: isler }, { data: kredi }, kalan] = await Promise.all([
    db.from("isler").select(IS_SUTUNLARI).eq("calisma_alani", alan.id).order("olusturma", { ascending: false }).limit(100),
    db.from("kredi_ozeti").select("is_id, calisma_alani, kredi, ses").eq("calisma_alani", alan.id),
    profil?.yonetici ? null : kalanHak(kullanici.id),
  ]);
  const harcanan = krediTopla(kredi, "is_id"), toplam = krediTopla(kredi, "calisma_alani")(alan.id);
  return (
    <>
      <header className="baslik"><div><h1>İstekler</h1><p className="soluk">
        {alan.ad} için yeni videolar. {kalan == null ? "Senin eklediğin istek onaylı sayılır." : hakYazisi(kalan)} Bu alanda şimdiye kadar {toplam.goruntu} görüntü ve {toplam.ses} ses kredisi harcandı.</p></div></header>
      {kalan !== 0 && <section className="kart yigin"><h2>Yeni video iste</h2>
        <EylemFormu eylem={istekEkle} dugme={profil?.yonetici ? "Üretim sırasına ekle" : "İsteği gönder"} koru>
          <label>Videonun adı<input type="text" name="baslik" required maxLength={120} /></label>
          <IstekIcerigi etiket="Ne anlatsın?" satir={6} ipucu="Nasıl başlasın, ne görünsün, nasıl bitsin?" />
          <div className="satir istek-satiri">
            <fieldset className="diller"><legend>Diller</legend>{Object.entries(DILLER).map(([k, ad]) => <label key={k} className="yan"><input type="checkbox" name="dil" value={k} defaultChecked={k === "tr"} />{ad}</label>)}</fieldset>
            {!profil?.yonetici && <fieldset className="diller goruntu"><legend>Görüntü</legend>
                <label className="yan"><input type="radio" name="goruntu" value="cizim" defaultChecked />Çizim ve yazı, hemen sıraya girer</label>
                <label className="yan"><input type="radio" name="goruntu" value="gercekci" />Gerçekçi yapay zekâ görüntüsü, önce onay bekler</label></fieldset>}
            <label>İstenen gün (boş kalabilir)<input type="date" name="gun" /></label>
            {profil?.yonetici && <label>En çok görüntü kredisi<input type="number" name="sinir" min={0} max={1000} defaultValue={50} required /></label>}
          </div>
        </EylemFormu>
        <p className="soluk kucuk">Bütün videolarda geçerli bilgileri burada tekrarlama, <Link href="/panel/marka">Marka</Link> sayfasına yaz.</p>
      </section>}
      {((isler || []) as Is[]).map((i) => (
        <IsKarti key={i.id} is={i} harcanan={harcanan(i.id)}>
          <div className="satir">
            {profil?.yonetici && i.durum === "bekliyor" && <OnayFormu id={i.id} sinir={i.kredi_sinir} />}
            {["bekliyor", "reddedildi"].includes(i.durum) && !i.onizleme && (yonetebilir || i.yazan === kullanici.id) && <form action={istekSil}><input type="hidden" name="id" value={i.id} /><Gonder sinif="dugme ikincil">Sil</Gonder></form>}
          </div>
        </IsKarti>))}
    </>
  );
}
