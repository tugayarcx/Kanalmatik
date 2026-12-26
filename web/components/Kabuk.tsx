import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { Menu } from "./Menu";
import { Nav } from "./Nav";

/** Panel ve yönetim sayfalarının ortak iskeleti: geniş ekranda solda menü, telefonda üstte "Menü" düğmesi. Sohbet sayfası bütün ekranı kullanır. */
export function Kabuk({ admin, onay, acik, uretim, menu = true, alt, children }: { admin?: boolean; onay?: number; acik?: boolean; uretim?: boolean; menu?: boolean; alt?: ReactNode; children: ReactNode }) {
  return (
    <div className="kabuk">
      <aside className="yan-menu">
        <Logo href={acik ? "/" : "/panel"} />
        {admin && <a className="dugme ajans-ac" href="/panel/ajans">Ajans</a>}
        <Menu>
          {menu && <Nav admin={admin} onay={onay} acik={acik} uretim={uretim} />}
          {alt && <div className="yan-alt">{alt}</div>}
        </Menu>
      </aside>
      <main>{children}</main>
    </div>
  );
}
