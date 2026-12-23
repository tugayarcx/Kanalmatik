import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { Nav } from "./Nav";

/** Panel ve yönetim sayfalarının ortak iskeleti: geniş ekranda solda menü, dar ekranda üstte. */
export function Kabuk({ admin, menu = true, alt, children }: { admin: boolean; menu?: boolean; alt?: ReactNode; children: ReactNode }) {
  return (
    <div className="kabuk">
      <aside className="yan-menu">
        <Logo href="/panel" />
        {menu && <Nav admin={admin} />}
        {alt && <div className="yan-alt">{alt}</div>}
      </aside>
      <main>{children}</main>
    </div>
  );
}
