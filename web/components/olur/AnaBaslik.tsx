import { iyelik, type OlurVerisi } from "@/lib/olur";

export function AnaBaslik({ v }: { v: OlurVerisi }) {
  const n = v.bekleyen.length;
  return (
    <header className="ana-baslik">
      <p>{v.tarih}</p>
      <h1>{v.toplam ? `Bantta ${v.toplam} video var.` : "Bantta video yok."} <span>{!n ? "Olur bekleyen yok." : v.yonetici || v.bekleyen.some((x) => x.karar) ? `${iyelik(n)} senin olurunu bekliyor.` : `${iyelik(n)} olur bekliyor.`}</span></h1>
    </header>
  );
}
