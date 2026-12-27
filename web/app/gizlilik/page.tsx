import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Gizlilik" };

// Depo herkese açık olduğu için adres koda yazılmaz.
const ILETISIM = process.env.ILETISIM_EPOSTA;

// Adresi Google'ın giriş ekranında yazıyor: taşınırsa oradaki link de değişmeli.
export default function GizlilikSayfasi() {
  return (
    <div className="orta"><div className="kart yigin"><Logo />
      <h1>Gizlilik</h1>
      <p className="soluk kucuk">Son güncelleme: 27 Aralık 2026</p>
      <p>Olur, markaların sosyal medya videolarını planladığı ve onayladığı bir uygulama. Bu sayfa hangi bilgiyi neden tuttuğumuzu anlatır.</p>
      <h2>Tuttuğumuz bilgiler</h2>
      <p>E-posta adresin, yazdıysan adın ve şifrenin geri çevrilemeyen özeti. Uygulamaya girdiğin marka bilgileri, video istekleri, notlar ve bağladığın hesapların paylaşım takvimi.</p>
      <h2>Google ile giriş</h2>
      <p>Google&apos;dan yalnız adını, e-posta adresini ve profil resmini alırız. Bunları hesabını açmak ve seni tanımak için kullanırız. Gmail, Drive ya da takvimine erişmeyiz. Bu bilgileri satmayız, reklamda ya da yapay zekâ eğitiminde kullanmayız.</p>
      <h2>Kimlerle paylaşırız</h2>
      <p>Uygulamayı çalıştıran hizmetlerle: Supabase (veritabanı ve giriş), Vercel (site) ve Resend (e-posta). Video isteklerinin metni, videoyu hazırlamak için Anthropic, Higgsfield ve ElevenLabs&apos;e gidebilir. Google&apos;dan gelen bilgiler bu üçüne gönderilmez. Marka alanındaki ekip arkadaşların adını ve e-postanı görebilir.</p>
      <h2>Çerezler</h2>
      <p>Yalnız oturumunu açık tutan ve seçtiğin marka alanını hatırlayan çerezleri kullanırız. Reklam ve izleme çerezi yok.</p>
      <h2>Silme ve iletişim</h2>
      <p>Bilgilerini hesabın durduğu sürece tutarız. Görmek, düzeltmek ya da sildirmek için {ILETISIM ? <><a href={`mailto:${ILETISIM}`}>{ILETISIM}</a> adresine yaz.</> : "seni davet eden kişiye yaz."}</p>
      <p><Link href="/giris">Girişe dön</Link></p>
    </div></div>
  );
}
