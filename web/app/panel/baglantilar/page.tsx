import { EylemFormu, Gonder } from "@/components/Form";
import { alanliOturum } from "@/lib/oturum";
import { baglantiAnahtariniYenile, baglantiSil, hesapGuncelle, relayBagla, senkronizeEt } from "../eylemler";

export default async function Baglantilar() {
  const { db, alan, yonetebilir } = await alanliOturum();
  const [{ data: bag }, { data: hesaplar }] = await Promise.all([
    db.from("baglantilar").select("id, ad, tur, anahtar_son4, son_senk, son_hata").eq("calisma_alani", alan.id).order("olusturma"),
    db.from("hesaplar").select("id, baglanti, kanal, dil, platform, kullanici_adi, gorunen_ad, aktif").eq("calisma_alani", alan.id).order("kanal").order("dil").order("platform"),
  ]);
  return (
    <>
      <header className="baslik"><h1>Bağlantılar</h1></header>
      <section className="kart yigin">
        <h2>Hesapları bağla</h2>
        <p className="soluk">
          Kanalmatik paylaşımları <a href="https://relay-panel-two.vercel.app" target="_blank" rel="noopener">Relay</a> üzerinden okur ve planlar.
          Instagram ve YouTube girişlerini Relay'de bir kez yaparsın; burada yalnız Relay anahtarını girersin. Relay'de <b>Hesaplar</b> sayfasının altındaki
          <b> Anahtar üret</b> düğmesine bas, <code>relay_</code> ile başlayan anahtarı buraya yapıştır. Anahtar şifrelenerek saklanır, kimseye gösterilmez.
        </p>
        {yonetebilir ? (
          <EylemFormu eylem={relayBagla} dugme="Bağla">
            <div className="satir" style={{ alignItems: "flex-end" }}>
              <label style={{ flex: "1 1 160px" }}>Ad<input type="text" name="ad" placeholder="ör. Ana Relay hesabı" /></label>
              <label style={{ flex: "3 1 280px" }}>Relay anahtarı<input type="password" name="anahtar" required placeholder="relay_…" autoComplete="off" /></label>
            </div>
          </EylemFormu>
        ) : <p className="mesaj hata">Bağlantı eklemek için çalışma alanında yönetici olmalısın.</p>}
      </section>
      {(bag || []).map((b) => {
        const hs = (hesaplar || []).filter((h) => h.baglanti === b.id);
        return (
          <section key={b.id} className="kart yigin">
            <div className="satir">
              <h3 style={{ margin: 0 }}>{b.ad}</h3>
              <span className="rozet notr">Relay · …{b.anahtar_son4}</span>
              {b.son_hata ? <span className="rozet kotu">hata</span> : <span className="rozet iyi">bağlı</span>}
              <span className="bosluk" />
              <form action={senkronizeEt}><input type="hidden" name="id" value={b.id} /><Gonder sinif="dugme ikincil">Eşitle</Gonder></form>
              {yonetebilir && <form action={baglantiSil}><input type="hidden" name="id" value={b.id} /><Gonder sinif="dugme tehlike">Kaldır</Gonder></form>}
            </div>
            <p className="soluk kucuk">Son eşitleme: {b.son_senk ? new Date(b.son_senk).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }) : "hiç"}</p>
            {b.son_hata && <p className="mesaj hata">{b.son_hata}</p>}
            {yonetebilir && (
              <details>
                <summary>Anahtarı yenile</summary>
                <EylemFormu eylem={baglantiAnahtariniYenile} dugme="Kaydet">
                  <input type="hidden" name="id" value={b.id} />
                  <label>Yeni Relay anahtarı<input type="password" name="anahtar" required autoComplete="off" /></label>
                </EylemFormu>
              </details>
            )}
            <table>
              <thead><tr><th>Kanal</th><th>Dil</th><th>Platform</th><th>Hesap</th><th>Panelde görünen ad</th><th>Göster</th><th /></tr></thead>
              <tbody>
                {hs.map((h) => (
                  <tr key={h.id}>
                    <td>{h.kanal}</td><td>{h.dil.toUpperCase()}</td><td>{h.platform}</td>
                    <td>{h.platform === "tiktok" && !h.kullanici_adi?.startsWith("@") ? <span className="soluk">henüz açılmadı</span> : h.kullanici_adi || <span className="rozet uyari">Relay'de bağla</span>}</td>
                    <td colSpan={3}>
                      <form action={hesapGuncelle} className="satir">
                        <input type="hidden" name="id" value={h.id} />
                        <input type="text" name="gorunen_ad" defaultValue={h.gorunen_ad || ""} placeholder="otomatik" style={{ flex: 1, minWidth: 140 }} disabled={!yonetebilir} />
                        <label className="yan"><input type="checkbox" name="aktif" defaultChecked={h.aktif} disabled={!yonetebilir} /> göster</label>
                        {yonetebilir && <Gonder sinif="dugme ikincil">Kaydet</Gonder>}
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="soluk kucuk">Yeni Instagram ya da YouTube hesabını Relay'de bağla, sonra burada Eşitle'ye bas.</p>
          </section>
        );
      })}
    </>
  );
}
