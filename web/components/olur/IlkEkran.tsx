import Link from "next/link";
import type { ReactNode } from "react";
import { alanOlustur, ilkIstek } from "@/app/panel/eylemler";
import { EylemFormu } from "@/components/Form";
import { IstekIcerigi } from "@/components/IstekIcerigi";
import { DENEME_HAKKI, DILLER } from "@/lib/istek";
import { Bant } from "./Bant";

/** Bandında henüz videosu olmayan üye: Olur'un kendi videolarını izler, ilk isteğini yanında yazar. `marka`: daha alanı da yok, adını burada verir. */
export function IlkEkran({ marka, hesapVar, children }: { marka?: boolean; hesapVar?: boolean; children?: ReactNode }) {
  return (
    <div className="ana-ekran">
      <div className="ana-ust">
        <Bant />
        <div className="ana-sag">
          <header className="ana-baslik"><p>Hoş geldin</p><h1>Bant hazır. <span style={{ display: "block" }}>İlk video ne olsun?</span></h1></header>
          <section className="ob-bolum">
            <h2>Videonu iste</h2>
            <p className="soluk">Bantta dönenler Olur’un kendi videoları. İsteğini gönderince kendi videon gelir, hangi durakta olduğunu buradan izlersin.</p>
            <EylemFormu eylem={ilkIstek} dugme="İsteği gönder" sinif="ilk-form" koru>
              {marka && <label>Markanın adı<input type="text" name="ad" placeholder="ör. Köşe Fırın" required maxLength={80} /></label>}
              <label>Videonun adı<input type="text" name="baslik" placeholder="ör. Sabah fırından ne çıkar?" required maxLength={120} /></label>
              <IstekIcerigi etiket="Ne anlatsın?" satir={4} ipucu="Nasıl başlasın, ne görünsün, nasıl bitsin?" />
              <fieldset className="diller"><legend>Diller</legend>{Object.entries(DILLER).map(([k, ad]) => <label key={k} className="yan"><input type="checkbox" name="dil" value={k} defaultChecked={k === "tr"} />{ad}</label>)}</fieldset>
              <fieldset className="diller goruntu"><legend>Görüntü</legend>
                <label className="yan"><input type="radio" name="goruntu" value="cizim" defaultChecked />Çizim ve yazı, hemen sıraya girer</label>
                <label className="yan"><input type="radio" name="goruntu" value="gercekci" />Gerçekçi yapay zekâ görüntüsü, önce onay bekler</label></fieldset>
            </EylemFormu>
            <p className="soluk kucuk">{DENEME_HAKKI} deneme videosu isteyebilirsin.</p>
            {marka ? (
              <details><summary>Önce hesaplarımı bağlamak istiyorum</summary>
                <EylemFormu eylem={alanOlustur} dugme="Devam et" sinif="ilk-form"><label>Markanın adı<input type="text" name="ad" required maxLength={80} /></label></EylemFormu>
              </details>)
              : !hesapVar && <Link className="ob-ikincil" href="/panel/baglantilar">Hesaplarını bağla</Link>}
          </section>
        </div>
      </div>
      {children}
    </div>
  );
}
