import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { yoneticiIstemci } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Gizlilik" };

// Depo herkese açık olduğu için adres koda yazılmaz.
const ILETISIM = process.env.ILETISIM_EPOSTA;

// Adresi Google'ın giriş ekranında yazıyor: taşınırsa oradaki link de değişmeli.
export default async function GizlilikSayfasi({ searchParams }: { searchParams: Promise<{ silme?: string }> }) {
  // Instagram'dan gelen silme isteğinin durumu (Meta, kişiye bu linki verir)
  const { silme } = await searchParams;
  const silindi = typeof silme === "string" && /^[0-9a-f]{16}$/.test(silme)
    && !!(await yoneticiIstemci().from("olaylar").select("id", { count: "exact", head: true }).eq("tur", "instagram_verisi_silindi").eq("detay->>kod", silme)).count;
  return (
    <div className="orta"><div className="kart yigin"><Logo />
      <h1>Gizlilik</h1>
      <p className="soluk kucuk">Son güncelleme: 31 Aralık 2026</p>
      {silme && <p className={"mesaj " + (silindi ? "bilgi" : "hata")}>{silindi ? "Silme isteğin tamamlandı. Instagram hesabından aldığımız bilgiler silindi." : "Bu kodla bir silme isteği bulunamadı."}</p>}
      <p>Olur, markaların sosyal medya videolarını planladığı ve onayladığı bir uygulama. Bu sayfa hangi bilgiyi neden tuttuğumuzu anlatır.</p>
      <h2>Tuttuğumuz bilgiler</h2>
      <p>E-posta adresin, yazdıysan adın ve şifrenin geri çevrilemeyen özeti. Uygulamaya girdiğin marka bilgileri, video istekleri, bunlara eklediğin fotoğraf, link ve metinler, notlar ve bağladığın hesapların paylaşım takvimi.</p>
      <h2>Google ile giriş</h2>
      <p>Google&apos;dan yalnız adını, e-posta adresini ve profil resmini alırız. Bunları hesabını açmak ve seni tanımak için kullanırız. Gmail, Drive ya da takvimine erişmeyiz. Bu bilgileri satmayız, reklamda ya da yapay zekâ eğitiminde kullanmayız.</p>
      <h2>Instagram ve YouTube hesabı bağlarsan</h2>
      <p>Şifreni görmeyiz; Meta&apos;nın ve Google&apos;ın kendi sayfasında izin verirsin. Hesabının adını ve son 14 günde çıkan videolarının başlığını, tarihini ve linkini okuruz. Bunları yalnız sana ve marka alanındaki ekibine takvimini göstermek için kullanırız. İzin, senin onayladığın videoyu hesabında paylaşmayı da kapsar. Meta bağlanırken mesaj iznini de sorabilir; mesajlarını okumayız ve göndermeyiz. İzin anahtarını şifreli saklarız. Hesaptan gelen bilgileri satmayız, reklamda ya da yapay zekâ eğitiminde kullanmayız.</p>
      <p>YouTube bağlantısı YouTube API Hizmetleri&apos;ni kullanır: <a href="https://www.youtube.com/t/terms">YouTube Hizmet Şartları</a>, <a href="https://policies.google.com/privacy">Google Gizlilik Politikası</a>.</p>
      <p>Bağlantılar sayfasında Kaldır&apos;a bastığında izin anahtarını ve o hesaptan gelen her şeyi hemen sileriz. İzni <a href="https://myaccount.google.com/permissions">Google hesabından</a> ya da Instagram için Meta Business ayarlarındaki bağlı uygulamalardan da geri alabilirsin.</p>
      <h2>Kimlerle paylaşırız</h2>
      <p>Uygulamayı çalıştıran hizmetlerle: Supabase (veritabanı ve giriş), Vercel (site) ve Resend (e-posta). Video isteklerinin metni ve ekleri, videoyu hazırlamak için Anthropic, Higgsfield ve ElevenLabs&apos;e gidebilir. Google&apos;dan gelen bilgiler bu üçüne gönderilmez. Marka alanındaki ekip arkadaşların adını ve e-postanı görebilir.</p>
      <h2>Çerezler</h2>
      <p>Yalnız oturumunu açık tutan ve seçtiğin marka alanını hatırlayan çerezleri kullanırız. Reklam ve izleme çerezi yok.</p>
      <h2>Silme ve iletişim</h2>
      <p>Bilgilerini hesabın durduğu sürece tutarız. Görmek, düzeltmek ya da sildirmek için {ILETISIM ? <><a href={`mailto:${ILETISIM}`}>{ILETISIM}</a> adresine yaz.</> : "seni davet eden kişiye yaz."}</p>
      <p><Link href="/giris">Girişe dön</Link></p>
    </div></div>
  );
}
