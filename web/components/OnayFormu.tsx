import { Gonder } from "@/components/Form";
import { istekOnayla, istekReddet } from "@/app/panel/istekEylemleri";

export function OnayFormu({ id }: { id: string }) {
  return (
    <>
      <form action={istekOnayla} className="satir"><input type="hidden" name="id" value={id} />
        <label className="yan">En çok<input type="number" name="sinir" min={0} max={1000} defaultValue={50} required style={{ width: 90 }} />görüntü kredisi</label><Gonder>Onayla</Gonder></form>
      <form action={istekReddet}><input type="hidden" name="id" value={id} /><Gonder sinif="dugme tehlike">Reddet</Gonder></form>
    </>
  );
}
