import { EylemFormu } from "@/components/Form";
import { acikAlan } from "@/lib/acik";
import { alanliOturum } from "@/lib/oturum";
import { acikAyarla, alanAyarla, alanOlustur, profilAyarla } from "../eylemler";

export default async function Ayarlar() {
  const { alan, yonetebilir, profil } = await alanliOturum();
  const acik = profil?.yonetici ? (await acikAlan()) === alan.id : false;
  return (
    <>
      <header className="baslik"><h1>Ayarlar</h1></header>
      <section className="kart yigin">
        <h2>Çalışma alanı</h2>
        {yonetebilir ? (
          <EylemFormu eylem={alanAyarla} dugme="Kaydet">
            <label>Ad<input type="text" name="ad" defaultValue={alan.ad} maxLength={80} /></label>
            <label>Hedef: her hesapta kaç günlük içerik hazır olsun<input type="number" name="hedef_gun" min={1} max={60} defaultValue={alan.hedef_gun} /></label>
          </EylemFormu>
        ) : <p className="soluk">{alan.ad} · hedef {alan.hedef_gun} gün. Değiştirmek için yönetici olmalısın.</p>}
      </section>
      {profil?.yonetici && (
        <section className="kart yigin">
          <h2>Girişsiz görüntüleme</h2>
          <p className="soluk">{acik ? "Açık: sitenin adresini bilen herkes bu alanın hesaplarını ve takvimini görür, hiçbir şeyi değiştiremez." : "Kapalı: bu alanı yalnız giriş yapan ekip görür."}</p>
          <EylemFormu eylem={acikAyarla} dugme={acik ? "Kapat" : "Herkese aç"}><input type="hidden" name="acik" value={acik ? "0" : "1"} /></EylemFormu>
        </section>
      )}
      <section className="kart yigin">
        <h2>Profilim</h2>
        <EylemFormu eylem={profilAyarla} dugme="Kaydet">
          <label>Adın<input type="text" name="ad" defaultValue={profil?.ad || ""} /></label>
        </EylemFormu>
      </section>
      <section className="kart yigin">
        <h2>Yeni çalışma alanı</h2>
        <p className="soluk">Başka bir marka ya da müşteri için ayrı alan aç; bağlantıları ve ekibi ayrı tutulur.</p>
        <EylemFormu eylem={alanOlustur} dugme="Aç"><label>Ad<input type="text" name="ad" required maxLength={80} /></label></EylemFormu>
      </section>
    </>
  );
}
