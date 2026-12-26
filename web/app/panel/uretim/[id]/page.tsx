import { notFound } from "next/navigation";
import { EylemFormu } from "@/components/Form";
import { VideoDetay } from "@/components/Uretim";
import { uretimOturumu } from "@/lib/oturum";
import { revizeIste } from "../../uretimEylemleri";

export default async function VideoSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const [{ d, yonetebilir }, { id }] = await Promise.all([uretimOturumu(), params]);
  const v = d.videolar.find((x) => x.id === id);
  if (!v) notFound();
  return (
    <VideoDetay v={v} d={d} kok="/panel">
      {yonetebilir && (
        <EylemFormu eylem={revizeIste} dugme="Revize iste">
          <input type="hidden" name="video" value={v.id} />
          <label>Ne değişsin?<textarea name="metin" rows={3} maxLength={600} required placeholder="ör. Kanca daha sert olsun, 12. saniyedeki yazı küçük kalmış." /></label>
          <p className="soluk kucuk">{v.asama >= 8 ? "Bu video yayında. Notun henüz çıkmamış hesaplara ve sonraki videolara uygulanır." : "Takvim değişmez. Ajan düzeltilmiş videoyu aynı güne ve saate koyar."}</p>
        </EylemFormu>)}
    </VideoDetay>
  );
}
