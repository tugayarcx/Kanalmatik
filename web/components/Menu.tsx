"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

/** Geniş ekranda hep açık; telefonda "Menü" düğmesiyle açılır, sayfa değişince kapanır. */
export function Menu({ children }: { children: ReactNode }) {
  const [acik, setAcik] = useState(false), yol = usePathname();
  useEffect(() => setAcik(false), [yol]);
  return (
    <>
      <button type="button" className="menu-ac" aria-expanded={acik} onClick={() => setAcik(!acik)}>{acik ? "Kapat" : "Menü"}</button>
      <div className={"menu-ic" + (acik ? " acik" : "")}>{children}</div>
    </>
  );
}
