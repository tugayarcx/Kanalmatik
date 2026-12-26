import { EylemFormu } from "@/components/Form";
import { MARKA_ALANLARI, markaSema } from "@/lib/istek";
import { alanliOturum } from "@/lib/oturum";
import { markaKaydet } from "../istekEylemleri";

export default async function Marka() {
  const { db, alan, profil, yonetebilir } = await alanliOturum();
  const { data } = await db.from("uretim").select("marka, marka_taslak").eq("calisma_alani", alan.id).maybeSingle();
  const m = markaSema.parse(data?.marka_taslak ?? data?.marka ?? {});
  return (
    <>
      <header className="baslik"><div><h1>Marka</h1><p className="soluk">{alan.ad} videolarının hepsinde geçerli bilgiler. Üretim ajanı her videodan önce burayı okur.</p></div></header>
      {data?.marka_taslak && <p className="mesaj hata">Son değişiklik onay bekliyor. Onaylanana kadar ajan önceki hali kullanır.</p>}
      <section className="kart"><EylemFormu eylem={markaKaydet} dugme={profil?.yonetici ? "Kaydet" : "Onaya gönder"}>
        {MARKA_ALANLARI.map(([k, ad, ornek]) => <label key={k}>{ad}<textarea name={k} rows={k === "prompt" ? 6 : 3} maxLength={4000} defaultValue={m[k]} placeholder={ornek} readOnly={!yonetebilir} /></label>)}
      </EylemFormu></section>
    </>
  );
}
