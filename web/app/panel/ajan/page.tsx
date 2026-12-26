import { EylemFormu } from "@/components/Form";
import { MARKA, type Ayar } from "@/lib/uretim";
import { uretimOturumu } from "@/lib/oturum";
import { ajanAyarla } from "../uretimEylemleri";

export default async function Ajan() {
  const { d, yonetebilir } = await uretimOturumu();
  const a = d.ayar;
  const sayi = (ad: keyof Ayar, etiket: string, min: number, max: number) => <label>{etiket}<input type="number" name={ad} min={min} max={max} required defaultValue={a[ad] as number} /></label>;
  const saat = (ad: keyof Ayar, etiket: string) => <label>{etiket}<input type="time" name={ad} required defaultValue={a[ad] as string} /></label>;
  const kutu = (ad: keyof Ayar, etiket: string) => <label className="yan"><input type="checkbox" name={ad} defaultChecked={a[ad] as boolean} />{etiket}</label>;
  return (
    <>
      <header className="baslik"><div><h1>Ajan</h1><p className="soluk">Video üretim ajanı bu kurallara göre çalışır. Kaydettiğin değişikliği bir sonraki turunda uygular; planlanmış paylaşımlar yerinde kalır.</p></div></header>
      <EylemFormu eylem={ajanAyarla} dugme="Kuralları kaydet">
        <fieldset disabled={!yonetebilir} className="ajan-kurallari">
          <section className="kart yigin"><h2>Ne zaman video üretsin</h2>
            {sayi("hedef_gun", "Hesapta bu kadar gün ya da daha az içerik kalınca", 3, 14)}
            {sayi("kredi_sinir", "Video başına en çok kredi", 0, 200)}
            {sayi("bakiye_uyari", "Bakiye bunun altına inince haber ver", 0, 2000)}</section>
          <section className="kart yigin"><h2>Çalışma saatleri</h2>
            {saat("tur_sabah", "Sabah turu")}{saat("tur_aksam", "Akşam turu")}{kutu("aksam_turu", "Akşam turu açık")}</section>
          <section className="kart yigin"><h2>Bildirim</h2>
            <label>Sana ne zaman yazsın<select name="bildirim" defaultValue={a.bildirim}><option value="tikaninca">Yalnız tıkanınca</option><option value="gunluk">Her turda kısa özet</option><option value="sessiz">Yalnız iş durursa</option></select></label>
            {kutu("pazar_ozeti", "Pazar günü haftalık özet")}</section>
          {(["tarih", "harita"] as const).map((m) => (
            <section key={m} className="kart yigin"><h2>{MARKA[m]} paylaşım saatleri</h2>
              {saat(`saat_${m}_tr`, "Türkçe")}{saat(`saat_${m}_en`, "İngilizce")}{saat(`saat_${m}_es`, "İspanyolca")}</section>))}
        </fieldset>
      </EylemFormu>
    </>
  );
}
