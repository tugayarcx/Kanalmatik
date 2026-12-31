"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { BANT_ETIKET, BANT_SVG } from "@/lib/bantCizim";
import { cizgiler, DURAKLAR, DURUS, kartCiz, kartYeri, kartYuzu, type BantKarti, type Durak } from "@/lib/bantYolu";

const HIZ = 2.4, IS = 2.1, TUR = 2.6 + IS; // bandın hızı (birim/sn), durakta geçen süre, bir adımın tamamı

// Örnek akış: yedi video, her an biri girişte, altısı duraklarda.
const ORNEK = ["Sabah fırından ne çıkar?", "Kahve kaç derecede demlenir?", "Sırt çantasına ne sığar?", "Balkonda domates olur mu?", "Üç dakikada masa düzeni", "Bu lamba nasıl yapıldı?", "Yağmurda koşu ayakkabısı"];
const ORNEK_NOT = ["", "İstek yazıldı, banda girdi.", "Metin yazılıyor, sahneler sıralanıyor.", "Seslendirme kaydediliyor.", "Görüntü, ses ve yazılar birleşiyor.", "Video hazır. Olur verilmeden yayına çıkmaz.", "Takvimdeki saatinde Instagram ve YouTube’da çıkar."];
const ORNEK_KART: BantKarti[] = ORNEK.map((ad, i) => ({ id: "o" + i, ad, asama: (7 - i) % 7, not: "", kapak: null }));

/** Kendi videolarının bantta durduğu yer. Olur kapısının önünde üç video sıraya girer. */
function yerler(l: BantKarti[]) {
  let olur = 0;
  return l.map((k) => DURUS[k.asama] - (k.asama === 5 ? .7 * olur++ : 0));
}
const yumusak = (p: number) => .45 * p + .55 * p * p * (3 - 2 * p);

/**
 * İzometrik üretim bandı. `kartlar` verilirse her video gerçekten bulunduğu durakta durur ve robotu orada çalışır.
 * Verilmezse örnek akış oynar: videolar durak durak yürür, altta biri baştan sona izlenir.
 */
export function Bant({ kartlar, durak, siradaki }: { kartlar?: BantKarti[]; durak?: Record<Durak, number>; siradaki?: string }) {
  const ornek = !kartlar, liste = kartlar ?? ORNEK_KART;
  const html = useMemo(() => {
    const yer = ornek ? liste.map((k) => DURUS[k.asama]) : liste.map(() => 0);
    const ciz = (onde: boolean) => liste.map((k, i) => ({ k, i })).filter(({ i }) => kartYeri(yer[i]).onde === onde).sort((a, b) => yer[a.i] - yer[b.i]).map(({ k, i }) => kartCiz(k, yer[i], i)).join("");
    return { __html: BANT_SVG.replace("%%C%%", cizgiler(0)).replace("%%A%%", () => ciz(false)).replace("%%O%%", () => ciz(true)) };
  }, [liste, ornek]);
  const kok = useRef<HTMLDivElement>(null), sahne = useRef<HTMLDivElement>(null), gelen = useRef(new Set<string>());
  const [an, setAn] = useState({ kart: ornek ? 6 : 0, asama: ornek ? 1 : liste[0]?.asama ?? 0, yolda: false }), [dur, setDur] = useState(false);
  const izlenen = useRef(an.kart), durdu = useRef(false), sec = useRef<(asama: number) => void>(() => {});
  durdu.current = dur;

  useLayoutEffect(() => {
    const svg = sahne.current!.querySelector("svg")!, arka = svg.querySelector(".ob-arka")!, on = svg.querySelector(".ob-on")!, cizgi = svg.querySelector(".ob-cizgi")!;
    const robot = new Map([...svg.querySelectorAll<SVGElement>("[data-robot]")].map((r) => [r.dataset.robot!, r])), kapi = svg.querySelector(".ob-kapi")!, direk = svg.querySelector(".ob-direk")!;
    const el = liste.map((_, i) => svg.querySelector<SVGGElement>(`[data-kart="${i}"]`)!), son: number[] = [], hedef = yerler(liste), sakin = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const koy = (i: number, s: number) => {
      if (son[i] === s) return;
      const y = kartYeri(s), e = el[i], ev = y.onde ? on : arka;
      if (e.parentNode !== ev || s < son[i]) ev.insertBefore(e, ev.firstChild); // geriden gelen kart hep arkada çizilir
      son[i] = s;
      e.setAttribute("opacity", y.gorunur.toFixed(2));
      e.children[0].setAttribute("points", y.golge); e.children[1].setAttribute("transform", y.yuz);
    };
    const calis = (asama: number, acik: boolean) => {
      const ad = DURAKLAR[asama - 1]?.[0];
      if (!ad) return;
      robot.get(ad)?.classList.toggle("calis", acik);
      if (ad === "olur") kapi.classList.toggle("calis", acik);
      if (ad === "yayin") direk.classList.toggle("calis", acik);
    };
    const isaretle = () => el.forEach((e, i) => e.classList.toggle("secili", i === izlenen.current));
    let kare = 0, once = 0, gorunur = true, t = 0, kay = 0, tik = () => {};

    if (ornek) {
      const asama = liste.map((k) => k.asama), vardi = liste.map(() => true);
      let adim = IS - TUR; // ilk kare: herkes durağında, işe yeni başlamış
      const goster = () => { const i = izlenen.current; setAn({ kart: i, asama: asama[i] || 1, yolda: !vardi[i] }); isaretle(); };
      liste.forEach((_, i) => calis(asama[i], true));
      sec.current = (a) => { const i = asama.indexOf(a); if (i >= 0) { izlenen.current = i; goster(); } };
      if (izlenen.current >= liste.length) izlenen.current = 6;
      isaretle();
      tik = () => {
        if (t - adim >= TUR) {
          adim = t;
          for (let a = 1; a < 7; a++) calis(a, false);
          asama.forEach((a, i) => { asama[i] = a === 6 ? 7 : a === 7 ? 1 : a + 1; vardi[i] = false; });
          if (asama[izlenen.current] === 7) izlenen.current = asama.indexOf(1);
          goster();
        }
        const gecen = t - adim;
        asama.forEach((a, i) => {
          if (vardi[i]) return;
          const p = Math.min(1, gecen * HIZ / (DURUS[a] - DURUS[a - 1] + .4));
          koy(i, DURUS[a - 1] + (DURUS[a] - DURUS[a - 1]) * yumusak(p));
          if (p < 1) return;
          vardi[i] = true;
          if (a === 7) { asama[i] = 0; el[i].dataset.asama = "0"; koy(i, 0); return; }
          el[i].dataset.asama = String(a); calis(a, true);
          if (i === izlenen.current) goster();
        });
      };
    } else {
      // Yeni gelen video baştan yürür, önce en ilerideki; zaten bantta olanlar yerinde kalır.
      const sira = liste.map((_, i) => i).filter((i) => !gelen.current.has(liste[i].id)).sort((a, b) => hedef[b] - hedef[a]);
      const basla = liste.map((k, i) => { const j = sira.indexOf(i); return sakin || j < 0 ? -1 : .3 + j * .55; }), bitti = liste.map(() => false);
      const varis = (i: number) => { bitti[i] = true; gelen.current.add(liste[i].id); el[i].dataset.asama = String(liste[i].asama); koy(i, hedef[i]); calis(liste[i].asama, true); };
      const goster = () => { const i = izlenen.current; if (liste[i]) setAn({ kart: i, asama: liste[i].asama, yolda: false }); isaretle(); };
      if (sira.length) izlenen.current = sira[0];
      if (izlenen.current >= liste.length) izlenen.current = 0;
      liste.forEach((_, i) => { if (basla[i] < 0) varis(i); else el[i].dataset.asama = "0"; });
      goster();
      let degis = TUR + 2;
      sec.current = (a) => { const i = liste.findIndex((k) => k.asama === a); if (i >= 0) { izlenen.current = i; degis = t + TUR * 2; goster(); } };
      tik = () => {
        liste.forEach((k, i) => {
          if (bitti[i] || t < basla[i]) return;
          const p = Math.min(1, (t - basla[i]) * HIZ * 1.8 / (hedef[i] + .4)), s = hedef[i] * yumusak(p);
          koy(i, s);
          el[i].dataset.asama = String(Math.max(0, DURUS.findLastIndex((d) => d <= s)));
          if (p === 1) varis(i);
        });
        if (liste.length > 1 && t >= degis) { degis = t + TUR; izlenen.current = (izlenen.current + 1) % liste.length; goster(); }
      };
    }

    const cal = (simdi: number) => {
      kare = 0;
      const fark = once ? Math.min(.05, (simdi - once) / 1000) : 0;
      once = simdi;
      if (!durdu.current) { t += fark; kay += fark * HIZ * .5; cizgi.setAttribute("d", cizgiler(kay)); tik(); }
      if (gorunur) kare = requestAnimationFrame(cal);
    };
    if (sakin) { setDur(true); return; }
    const goz = new IntersectionObserver(([e]) => { gorunur = e.isIntersecting; if (gorunur && !kare) { once = 0; kare = requestAnimationFrame(cal); } });
    goz.observe(kok.current!);
    kare = requestAnimationFrame(cal);
    return () => { cancelAnimationFrame(kare); goz.disconnect(); };
  }, [liste, ornek]);

  const k = liste[an.kart] ?? liste[0], bu = DURAKLAR[an.asama - 1], kapak = k?.kapak ?? null, yuz = useMemo(() => ({ __html: kartYuzu(kapak) }), [kapak]);
  return (
    <div className={"bant" + (dur ? " dur" : "") + (ornek ? "" : " kendi")} ref={kok}>
      <div className="bant-sahne">
        {ornek && <span className="bant-ornek">Örnek akış</span>}
        <button type="button" className="bant-dur" aria-label={dur ? "Bandı oynat" : "Bandı durdur"} onClick={() => setDur(!dur)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={dur ? "M5 3l8 5-8 5z" : "M4 3h3v10H4zM9 3h3v10H9z"} /></svg></button>
        <div ref={sahne} dangerouslySetInnerHTML={html} />
        {DURAKLAR.map(([d, ad], i) => (
          <button key={d} type="button" className={`bant-et d-${d}` + (d === "olur" ? " bant-olur" : "") + (an.asama === i + 1 ? " secili" : "")} style={{ left: BANT_ETIKET[d][0] + "%", top: BANT_ETIKET[d][1] + "%" }} onClick={() => sec.current(i + 1)}>
            {d !== "olur" && <i />}<b>{ad}</b>{!!durak?.[d] && durak[d]}
          </button>))}
      </div>
      {k && bu && (
        <div className="bant-alt">
          <svg className="bant-kart" viewBox="-3 -3 96 166" data-asama={an.yolda ? an.asama - 1 : an.asama} aria-hidden="true" dangerouslySetInnerHTML={yuz} />
          <div>
            <b>{k.ad}</b>
            <p>{ornek ? an.yolda ? `${bu[1]} durağına gidiyor.` : ORNEK_NOT[an.asama] : k.not}</p>
            <span className="bant-yol" role="img" aria-label={`${bu[1]} durağında, altı duraktan ${an.asama}.`}>{DURAKLAR.map(([d], i) => <i key={d} className={i < an.asama ? "dolu d-" + d : undefined} />)}</span>
          </div>
        </div>)}
      {siradaki && <p>{siradaki}</p>}
    </div>
  );
}
