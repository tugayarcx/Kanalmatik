import { VideoListesi } from "@/components/olur/VideoListesi";
import { olurVerisi } from "@/lib/olur";
import { alanliOturum } from "@/lib/oturum";

export const maxDuration = 60;

export default async function Videolar() {
  const { videolar, yonetici, bekleyen } = await olurVerisi(await alanliOturum());
  return (
    <>
      <header className="baslik"><div><h1>Videolar</h1><p className="soluk">Bekleyenler, takvimdekiler ve son bir haftada çıkanlar. Kapağa dokun, video açılır.</p></div></header>
      <VideoListesi videolar={videolar} ilk={yonetici && bekleyen.length ? "bekliyor" : null} />
    </>
  );
}
