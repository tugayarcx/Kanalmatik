import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Bant } from "@/components/olur/Bant";
import { Pil } from "@/components/Pil";
import { Platform } from "@/components/Platform";
import { bugunIstanbul, gunEkle } from "@/lib/pil";

const ORNEK = [
  ["instagram", "Türkçe", 7], ["youtube", "Türkçe", 7], ["instagram", "İngilizce", 5], ["youtube", "İngilizce", 6], ["instagram", "İspanyolca", 2],
] as const;
const ADIMLAR = [
  ["#ffb000", "İsteyin", "Aklınızdaki videoyu birkaç cümleyle yazın."],
  ["#3a6ff7", "Hazırlansın", "Onaylanan istek banda girer: senaryo, ses, kurgu."],
  ["#22a55b", "Yayına girsin", "Video takvimdeki yerini alır, günü gelince çıkar."],
] as const;
const BANT = { bekleyen: [], durak: { fikir: 0, senaryo: 0, ses: 0, kurgu: 0, olur: 0, yayin: 0 }, siradaki: "Fikirden yayına altı durak." };

/** Olur'un herkese açık ilk sayfası. */
export function Acilis() {
  const bosGun = new Date(gunEkle(bugunIstanbul(), 2) + "T12:00:00Z").toLocaleDateString("tr-TR", { weekday: "long", timeZone: "UTC" });
  return (
    <div className="acilis">
      <header><Logo /><Link className="dugme ikincil" href="/giris">Giriş yap</Link></header>
      <main>
        <section className="on olur-on">
          <div>
            <h1>Uğraşmadan <span className="renkli">olur mu?</span></h1>
            <p>Instagram ve YouTube videolarınız Olur’un bandında hazırlanır, takviminize girer. Siz ne istediğinizi yazarsınız.</p>
            <Link className="dugme buyukce" href="/giris?kayit=1">Hesap açın</Link>
          </div>
          <Bant v={BANT} />
        </section>

        <ol className="adimlar" id="nasil">{ADIMLAR.map(([renk, ad, metin]) => <li key={ad}><i style={{ background: renk }} /><h2>{ad}</h2><p>{metin}</p></li>)}</ol>

        <section className="ikili">
          <div><h2>Kaç gün hazır, görürsünüz</h2>
            <p>Her hesabın önünde kaç günlük video olduğu tek ekranda durur. Üç güne inen hesap kırmızıya döner.</p></div>
          <ul className="ornek" aria-label="Örnek hesap listesi">
            {ORNEK.map(([p, ad, g]) => (
              <li key={p + ad}><Platform ad={p} /><span>{ad}</span><Pil gun={g} hedef={7} /><b>{g} gün</b></li>
            ))}
          </ul>
        </section>

        <section className="ikili">
          <div><h2>Claude’a sorun, planlasın</h2>
            <p>Hesaplarınızı Claude’a bağlayın. Durumu okur, izin verirseniz boş günlere paylaşım planlar.</p></div>
          <div className="ornek-sohbet" aria-label="Örnek konuşma">
            <p className="ben">Bu hafta hangi hesap boşalıyor?</p>
            <p>İspanyolca Instagram. İki günlük video kalmış, {bosGun} boş.</p>
          </div>
        </section>
      </main>
      <footer><Logo /><Link href="/gizlilik">Gizlilik</Link></footer>
    </div>
  );
}
