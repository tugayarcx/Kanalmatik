import { headers } from "next/headers";
import { EylemFormu, Gonder } from "@/components/Form";
import { Platform, platformAdi } from "@/components/Platform";
import { ajansEvi, OLUR } from "@/lib/adres";
import { bagliyorMu, DOGRUDAN } from "@/lib/dogrudan";
import { DILLER } from "@/lib/istek";
import { alanliOturum } from "@/lib/oturum";
import { baglantiAnahtariniYenile, baglantiSil, hesapBagla, hesapGuncelle, kanalTasi, relayBagla, senkronizeEt } from "../eylemler";

const SONUC: Record<string, string> = {
  tamam: "Hesap bağlandı.",
  iptal: "İzin vermediğin için hesap bağlanmadı. İstediğinde yeniden deneyebilirsin.",
  sure: "Bağlama isteğinin süresi doldu. Yeniden dene.",
  izin: "Bütün izinler verilmedi. Yeniden dene ve listedeki izinlerin hepsini açık bırak.",
  kanal: "Bu Google hesabında YouTube kanalı yok. Kanalın olduğu hesabı seç.",
  hesap: "Bağlanacak Instagram hesabı bulunamadı. Hesabın işletme ya da içerik üreticisi hesabı olmalı; açılan sayfada onu seç.",
  yetki: "Hesap bağlamak için bu alanda yönetici olmalısın.",
  hata: "Hesap bağlanamadı. Birazdan yeniden dene.",
};

export default async function Baglantilar({ searchParams }: { searchParams: Promise<{ sonuc?: string }> }) {
  const { db, alan, alanlar, yonetebilir, kullanici } = await alanliOturum();
  const { sonuc } = await searchParams, ajans = ajansEvi(await headers());
  const acik = DOGRUDAN.filter((p) => bagliyorMu(p, kullanici.email));
  const [{ data: bag }, { data: hesaplar }] = await Promise.all([
    db.from("baglantilar").select("id, ad, tur, anahtar_son4, son_senk, son_hata").eq("calisma_alani", alan.id).order("olusturma"),
    db.from("hesaplar").select("id, baglanti, kanal, dil, platform, kullanici_adi, gorunen_ad, aktif").eq("calisma_alani", alan.id).order("kanal").order("dil").order("platform"),
  ]);
  const diger = alanlar.filter((a) => a.id !== alan.id && a.rol !== "uye");
  const { data: disarida } = yonetebilir && diger.length
    ? await db.from("hesaplar").select("baglanti, kanal, calisma_alani").in("calisma_alani", diger.map((a) => a.id)).not("baglanti", "is", null).not("kaynak_id", "like", "instagram:%").not("kaynak_id", "like", "youtube:%").order("kanal")
    : { data: [] };
  const tasinabilir = [...new Map((disarida || []).map((h) => [`${h.baglanti}|${h.kanal}`, `${h.kanal} (${diger.find((a) => a.id === h.calisma_alani)?.ad})`]))];
  const dogrudan = (bag || []).filter((b) => b.tur !== "relay"), relay = (bag || []).filter((b) => b.tur === "relay");
  const relayFormu = (
    <>
        <p className="soluk">
          Olur paylaşımları <a href="https://relay-panel-two.vercel.app" target="_blank" rel="noopener">Relay</a> üzerinden okur ve planlar.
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
    </>
  );
  return (
    <>
      <header className="baslik"><h1>Bağlantılar</h1></header>
      {sonuc && SONUC[sonuc] && <p className={"mesaj " + (sonuc === "tamam" ? "bilgi" : "hata")} role="status">{SONUC[sonuc]}</p>}
      <section className="kart yigin">
        <h2>Hesapları bağla</h2>
        {!acik.length && !dogrudan.length ? relayFormu : <>
          {!yonetebilir ? <p className="mesaj hata">Hesap bağlamak için çalışma alanında yönetici olmalısın.</p>
            : ajans ? <p className="soluk">Instagram ve YouTube hesapları Olur’dan bağlanır. <a href={OLUR + "/panel/baglantilar"}>Olur’da aç</a></p>
            : acik.length > 0 && <>
              <p className="soluk">Düğmeye bas, açılan sayfada hesabına gir ve izin ver. Şifreni görmeyiz, istediğin an kaldırabilirsin.</p>
              {acik.map((p) => (
                <EylemFormu key={p} eylem={hesapBagla} dugme={`${platformAdi(p)} bağla`} sinif="hesap-bagla">
                  <input type="hidden" name="platform" value={p} />
                  <Platform ad={p} />
                  <label><span className="soluk kucuk">Hesabın dili</span><select name="dil" defaultValue="tr">{Object.entries(DILLER).map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}</select></label>
                </EylemFormu>
              ))}
              {acik.includes("instagram") && <p className="soluk kucuk">Instagram hesabın işletme ya da içerik üreticisi hesabı olmalı; Instagram’da Ayarlar’dan ücretsiz çevrilir. Açılan sayfada Instagram ya da Facebook ile girer, işletme portföyünü ve hesabını seçersin. Mesaj izni sorulsa da mesajlarını okumayız.</p>}
              {acik.includes("youtube") && <p className="soluk kucuk">YouTube bağlayınca <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube Hizmet Şartları</a>’nı kabul etmiş olursun.</p>}
            </>}
          {dogrudan.map((b) => {
            const h = (hesaplar || []).find((x) => x.baglanti === b.id);
            return (
              <div key={b.id} className="bagli-hesap">
                <Platform ad={b.tur} />
                <div><b>{h?.kullanici_adi || b.ad}</b><span className={b.son_hata ? "hata-yazi kucuk" : "soluk kucuk"}>{b.son_hata || `${platformAdi(b.tur)}, ${DILLER[h?.dil as keyof typeof DILLER] ?? ""}`}</span></div>
                <form action={senkronizeEt}><input type="hidden" name="id" value={b.id} /><Gonder sinif="dugme ikincil">Eşitle</Gonder></form>
                {yonetebilir && <form action={baglantiSil}><input type="hidden" name="id" value={b.id} /><Gonder sinif="dugme tehlike">Kaldır</Gonder></form>}
              </div>
            );
          })}
          <details><summary>Relay anahtarım var</summary><div className="yigin" style={{ marginTop: 12 }}>{relayFormu}</div></details>
        </>}
      </section>
      {tasinabilir.length > 0 && (
        <section className="kart yigin">
          <h2>Başka alandaki kanalı buraya al</h2>
          <p className="soluk">Kanalın hesapları ve takvimi {alan.ad} alanına geçer, eski alanda görünmez. Planlı paylaşımlar değişmez.</p>
          <EylemFormu eylem={kanalTasi} dugme="Buraya al">
            <label>Kanal<select name="kanal" required defaultValue=""><option value="" disabled>Seç</option>{tasinabilir.map(([v, ad]) => <option key={v} value={v}>{ad}</option>)}</select></label>
          </EylemFormu>
        </section>
      )}
      {relay.map((b) => {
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
