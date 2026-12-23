import { Logo } from "@/components/Logo";
import { GirisFormu } from "./GirisFormu";

export default async function GirisSayfasi({ searchParams }: { searchParams: Promise<{ sonra?: string; kayit?: string }> }) {
  const s = await searchParams;
  return (
    <div className="orta">
      <div className="kart yigin">
        <Logo />
        <GirisFormu sonra={s.sonra || "/panel"} kayit={!!s.kayit} />
      </div>
    </div>
  );
}
