import { EylemFormu } from "@/components/Form";
import { alanliOturum } from "@/lib/oturum";
import { alanAyarla, alanOlustur, profilAyarla } from "../eylemler";

export default async function Ayarlar() {
  const { alan, yonetebilir, profil } = await alanliOturum();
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
