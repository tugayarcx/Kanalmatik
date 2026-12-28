import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function Bulunamadi() {
  return <div className="orta"><div className="kart yigin"><Logo /><h2>Bu sayfa yok</h2><p><Link className="dugme" href="/">Ana sayfa</Link></p></div></div>;
}
