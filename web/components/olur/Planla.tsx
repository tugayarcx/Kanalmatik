"use client";
import { paylasimIptal, paylasimPlanla, paylasimTekrar } from "@/app/panel/yayinEylemleri";
import type { OlurVideo } from "@/lib/olurTipleri";
import { EylemFormu } from "../Form";
import { Platform } from "../Platform";

/** Oluru verilmiş videoyu kişinin doğrudan bağladığı hesaplara planlar. */
export function Planla({ v }: { v: OlurVideo }) {
  if (v.plan) {
    const { alan, bekleyen, cikmayan } = v.plan;
    const gizli = (idler: string[]) => <><input type="hidden" name="alan" value={alan} />{idler.map((id) => <input key={id} type="hidden" name="plan" value={id} />)}</>;
    return <>
      {cikmayan.length > 0 && <EylemFormu eylem={paylasimTekrar} dugme="Yeniden dene">{gizli(cikmayan)}</EylemFormu>}
      <EylemFormu eylem={paylasimIptal} dugme="Paylaşımı iptal et" ikincil>{gizli([...bekleyen, ...cikmayan])}</EylemFormu>
    </>;
  }
  if (!v.planla) return null;
  const { alan, hesaplar, gun } = v.planla;
  return (
    <details className="planla">
      <summary>Hesabında paylaş</summary>
      <EylemFormu eylem={paylasimPlanla} dugme="Planla">
        <input type="hidden" name="alan" value={alan} /><input type="hidden" name="is" value={v.id} />
        {hesaplar.map((h) => <label key={h.id} className="yan"><input type="checkbox" name="hesap" value={h.id} defaultChecked={hesaplar.length === 1} /><Platform ad={h.platform} />{h.ad}</label>)}
        <div className="satir"><label style={{ flex: 2 }}>Gün<input type="date" name="gun" required defaultValue={gun} min={gun} /></label><label style={{ flex: 1 }}>Saat<input type="time" name="saat" required defaultValue="20:00" step={300} /></label></div>
        <label>Başlık<input type="text" name="baslik" required maxLength={100} defaultValue={v.ad} /></label>
        <label>Açıklama<textarea name="aciklama" rows={3} maxLength={2200} /></label>
        <label className="yan"><input type="checkbox" name="yapay" />Gerçekçi yapay zekâ görüntüsü var, etiketle</label>
        <p className="soluk kucuk">Saat İstanbul saati. Herkese açık çıkar; YouTube’da “çocuklara özel değil” olarak yüklenir.</p>
      </EylemFormu>
    </details>);
}
