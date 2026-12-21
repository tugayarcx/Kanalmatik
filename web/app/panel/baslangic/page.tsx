import { redirect } from "next/navigation";
import { EylemFormu } from "@/components/Form";
import { oturum } from "@/lib/oturum";
import { alanOlustur } from "../eylemler";

export default async function Baslangic() {
  const { alan } = await oturum();
  if (alan) redirect("/panel");
  return (
    <section className="kart yigin" style={{ maxWidth: 560 }}>
      <h1>Hoş geldin</h1>
      <p className="soluk">Önce bir çalışma alanı aç. Hesaplar, bağlantılar ve ekip bu alanın altında durur. Bir davet linkin varsa onu aç, bu adıma gerek kalmaz.</p>
      <EylemFormu eylem={alanOlustur} dugme="Çalışma alanını aç">
        <label>Çalışma alanının adı<input type="text" name="ad" placeholder="ör. Masalsı Tarih" required maxLength={80} /></label>
      </EylemFormu>
    </section>
  );
}
