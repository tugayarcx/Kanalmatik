import { redirect } from "next/navigation";
import { EylemFormu } from "@/components/Form";
import { IlkEkran } from "@/components/olur/IlkEkran";
import { oturum } from "@/lib/oturum";
import { alanOlustur } from "../eylemler";

export default async function Baslangic() {
  const { alan, profil } = await oturum();
  if (alan && !profil?.yonetici) redirect("/panel");
  if (!alan && !profil?.yonetici) return <IlkEkran marka />;
  return (
    <section className="kart yigin" style={{ maxWidth: 560 }}>
      <h1>{alan ? "Yeni alan aç" : "Hoş geldin"}</h1>
      <p className="soluk">{alan ? "Her markanın kendi alanı olur: hesapları, marka bilgisi, istekleri, ekibi ve kredi kaydı ayrı durur."
        : "Önce bir çalışma alanı aç. Hesaplar, bağlantılar ve ekip bu alanın altında durur. Bir davet linkin varsa onu aç, bu adıma gerek kalmaz."}</p>
      <EylemFormu eylem={alanOlustur} dugme="Çalışma alanını aç">
        <label>Çalışma alanının adı<input type="text" name="ad" placeholder="ör. Köşe Fırın" required maxLength={80} /></label>
      </EylemFormu>
    </section>
  );
}
