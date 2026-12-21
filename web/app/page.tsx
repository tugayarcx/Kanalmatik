import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Pil } from "@/components/Pil";

export default function Giris() {
  return (
    <div className="kap">
      <header className="ustbar"><Logo /><span className="bosluk" /><Link className="dugme ikincil" href="/giris">Giriş yap</Link></header>
      <main>
        <section className="kart yigin" style={{ padding: 28 }}>
          <h1>Bütün kanallarının içerik pili tek ekranda</h1>
          <p className="soluk" style={{ maxWidth: "60ch" }}>
            Kanalmatik, Relay ile planladığın Instagram Reels ve YouTube Shorts paylaşımlarını hesap hesap izler: her hesapta kaç gün içerik hazır,
            hangi gün boş, hangi paylaşım hata verdi. Ekibini davet et, Claude'u bağla; Claude durumu okur, istersen boşlukları kendisi doldurur.
          </p>
          <div className="satir"><Link className="dugme" href="/giris?kayit=1">Ücretsiz başla</Link><Link className="dugme ikincil" href="/giris">Hesabım var</Link></div>
        </section>
        <section className="izgara">
          {[["Hesapları bağla", "Relay anahtarını bir kez gir; bütün kanalların, dillerin ve Instagram/YouTube hesapların otomatik gelir.", 7],
            ["Pili izle", "Her hesap için bugünden itibaren kesintisiz kaç gün planlı içerik var. 3 günün altında lamba yanar.", 3],
            ["Claude'a bağla", "Kişisel bağlantı adresini Claude'a ekle. Claude hesapların durumunu okur, istersen planlar.", 5]].map(([b, a, g]) => (
            <div key={b as string} className="kart yigin"><Pil gun={g as number} hedef={7} /><h3>{b}</h3><p className="soluk">{a}</p></div>
          ))}
        </section>
      </main>
    </div>
  );
}
