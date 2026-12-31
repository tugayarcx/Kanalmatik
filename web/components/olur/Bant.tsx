"use client";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ADIM_ADI, type Adim } from "@/lib/adimTipleri";
import { BANT_ETIKET, BANT_SVG } from "@/lib/bantCizim";
import { cizgiler, DURAKLAR, DURUS, kartCiz, kartYeri, kartYuzu, type BantKarti, type Durak } from "@/lib/bantYolu";
import { ORNEK_KART } from "@/lib/ornekAkis";

const HIZ = 2.4, IS = 2.1, TUR = 2.6 + IS; // bandın hızı (birim/sn), durakta geçen süre, bir adımın tamamı

/** Bir adımın ekranda kaldığı süre: yazısı okunacak kadar. */
const oku = (a: Adim) => Math.max(IS, .9 + a.metin.length * .038);
const kimlik = (k: BantKarti) => k.id.split("|")[0];

/** Kendi videolarının bantta durduğu yer. Olur kapısının önünde üç video sıraya girer. */
function yerler(l: BantKarti[]) {
  let olur = 0;
  return l.map((k) => DURUS[k.asama] - (k.asama === 5 ? .7 * olur++ : 0));
}
const yumusak = (p: number) => .45 * p + .55 * p * p * (3 - 2 * p);

/**
 * İzometrik üretim bandı. `kartlar` verilirse her video gerçekten bulunduğu durakta durur ve robotu orada çalışır.
 * Kayıtlı adımları varsa yapılışı oynar: video her adımın durağına gider, düzeltmede geri döner.
 * Kart verilmezse Olur'un kendi videoları durak durak yürür, altta biri baştan sona izlenir.
 */
export function Bant({ kartlar, durak, siradaki }: { kartlar?: BantKarti[]; durak?: Record<Durak, number>; siradaki?: string }) {
  const ornek = !kartlar, imza = kartlar ? JSON.stringify(kartlar) : "", yol = useRouter();
  // Sayfa tazelenince kartlar değişmediyse bant kaldığı yerden sürer.
  const liste = useMemo<BantKarti[]>(() => imza ? JSON.parse(imza) : ORNEK_KART, [imza]);
  const html = useMemo(() => {
    const yer = ornek ? liste.map((k) => DURUS[k.asama]) : liste.map(() => 0);
    const ciz = (onde: boolean) => liste.map((k, i) => ({ k, i })).filter(({ i }) => kartYeri(yer[i]).onde === onde).sort((a, b) => yer[a.i] - yer[b.i]).map(({ k, i }) => kartCiz(k, yer[i], i)).join("");
    return { __html: BANT_SVG.replace("%%C%%", cizgiler(0)).replace("%%A%%", () => ciz(false)).replace("%%O%%", () => ciz(true)) };
  }, [liste, ornek]);
  const kok = useRef<HTMLDivElement>(null), sahne = useRef<HTMLDivElement>(null), gelen = useRef(new Set<string>()), oynanan = useRef(new Map<string, number>()), dizi = useRef<HTMLOListElement>(null);
  const [an, setAn] = useState({ kart: ornek ? 6 : 0, asama: ornek ? 1 : liste[0]?.asama ?? 0, yolda: false, adim: -1 }), [dur, setDur] = useState(false);
  const izlenen = useRef(an.kart), durdu = useRef(false), sec = useRef<(asama: number) => void>(() => {}), git = useRef<(kart: number, adim: number) => void>(() => {});
  durdu.current = dur;

  // Hazırlanan video varken yeni adımlar kendiliğinden gelir.
  const canli = !ornek && liste.some((k) => k.asama >= 2 && k.asama <= 4);
  useEffect(() => {
    if (!canli) return;
    const z = setInterval(() => { if (!document.hidden) yol.refresh(); }, 45_000);
    return () => clearInterval(z);
  }, [canli, yol]);
  useEffect(() => {
    const l = dizi.current, e = l?.children[an.adim] as HTMLElement | undefined;
    if (l && e) l.scrollTo({ top: e.offsetTop - l.clientHeight / 2 + e.clientHeight / 2, behavior: "smooth" });
  }, [an.adim, an.kart]);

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
    const tur = (i: number, a?: Adim) => { if (a) el[i].dataset.tur = a.tur; else delete el[i].dataset.tur; };
    const isaretle = () => el.forEach((e, i) => e.classList.toggle("secili", i === izlenen.current));
    let kare = 0, once = 0, gorunur = true, t = 0, kay = 0, tik = () => {};

    if (ornek) {
      const asama = liste.map((k) => k.asama), vardi = liste.map(() => true);
      let adim = IS - TUR, sure = TUR, vardigi = 0, no = -1; // ilk kare: herkes durağında, işe yeni başlamış
      /** İzlenen videonun bulunduğu duraktaki adımları. */
      const buradakiler = () => { const i = izlenen.current; return vardi[i] ? (liste[i].adimlar ?? []).map((a, n) => ({ a, n })).filter(({ a }) => a.asama === asama[i]) : []; };
      const yaz = (n: number) => { const i = izlenen.current; no = n; el.forEach((e, j) => tur(j, j === i ? liste[i].adimlar?.[n] : undefined)); setAn({ kart: i, asama: asama[i] || 1, yolda: !vardi[i], adim: n }); };
      const goster = () => {
        const b = buradakiler();
        vardigi = t; if (b.length) sure = Math.max(TUR, t - adim + b.reduce((x, { a }) => x + oku(a), 0));
        yaz(b[0]?.n ?? -1); isaretle();
      };
      liste.forEach((_, i) => calis(asama[i], true));
      sec.current = (a) => { const i = asama.indexOf(a); if (i >= 0) { izlenen.current = i; goster(); } };
      if (izlenen.current >= liste.length) izlenen.current = 6;
      goster();
      tik = () => {
        if (t - adim >= sure) {
          adim = t; sure = TUR;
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
        let s = t - vardigi;
        const b = buradakiler(), x = b.find(({ a }) => (s -= oku(a)) < 0) ?? b.at(-1);
        if (x && x.n !== no) yaz(x.n);
      };
    } else {
      const adimlar = liste.map((k) => k.adimlar ?? []), gorulen = (i: number) => oynanan.current.get(kimlik(liste[i])) ?? 0;
      const yeniVar = (i: number) => adimlar[i].length > gorulen(i);
      // Yapılışı oynayan video. `n`: adımı, `bas`: durağa yola çıktığı an, `var`: vardığı an.
      let oyun: { i: number; n: number; nereden: number; bas: number; vardi: number } | null = null, degis = 0;
      const bosta = (asama: number) => !liste.some((k, i) => bitti[i] && i !== oyun?.i && k.asama === asama);
      const yer = (i: number, n: number) => n < adimlar[i].length && adimlar[i][n].asama !== liste[i].asama ? DURUS[adimlar[i][n].asama] : hedef[i];
      const goster = (n = -1) => { const i = izlenen.current; if (liste[i]) setAn({ kart: i, asama: n >= 0 ? adimlar[i][n].asama : liste[i].asama, yolda: false, adim: n }); isaretle(); };
      const birak = () => {
        if (!oyun) return;
        const { i, n } = oyun; oyun = null;
        svg.classList.remove("oyun"); tur(i);
        const a = adimlar[i][n]?.asama; if (a && bosta(a)) calis(a, false);
      };
      const adimaGit = (i: number, n: number) => {
        if (oyun && oyun.i !== i) { const e = oyun.i; birak(); varis(e); }
        const onceki = oyun && adimlar[i][oyun.n]?.asama;
        if (!oyun) { svg.classList.add("oyun"); if (liste.every((k, j) => j === i || !bitti[j] || k.asama !== liste[i].asama)) calis(liste[i].asama, false); }
        bitti[i] = false; izlenen.current = i;
        oyun = { i, n, nereden: son[i] ?? 0, bas: t, vardi: -1 };
        if (onceki && onceki !== adimlar[i][n]?.asama && bosta(onceki)) calis(onceki, false);
        tur(i);
      };
      /** Baştan ya da kalınan adımdan oynatır; kart oynamaya son görülen adımın durağından başlar. */
      const oynat = (i: number, n = gorulen(i)) => { if (oyun?.i === i) return; if (n >= adimlar[i].length) n = 0; if (n === 0) koy(i, 0); adimaGit(i, n); };
      const oyunTik = () => {
        const o = oyun!, { i, n } = o, h = yer(i, n), yolu = Math.abs(h - o.nereden), a = adimlar[i][n];
        if (o.vardi < 0) {
          const p = yolu < .01 ? 1 : Math.min(1, (t - o.bas) * HIZ * 1.8 / (yolu + .4)), s = o.nereden + (h - o.nereden) * yumusak(p);
          koy(i, s);
          el[i].dataset.asama = String(Math.max(0, DURUS.findLastIndex((d) => d <= s + .01)));
          if (p < 1) return;
          o.vardi = t;
          if (!a) { birak(); varis(i); degis = t + TUR; goster(); return; }
          el[i].dataset.asama = String(a.asama); tur(i, a); calis(a.asama, true); goster(n);
          oynanan.current.set(kimlik(liste[i]), Math.max(gorulen(i), n + 1));
        } else if (t - o.vardi >= oku(a)) adimaGit(i, n + 1);
      };
      // Yeni gelen video baştan yürür, önce en ilerideki; zaten bantta olanlar yerinde kalır. Yapılışı kayıtlı ilk video yürürken onu oynar.
      const bitti = liste.map(() => false), varis = (i: number) => { bitti[i] = true; gelen.current.add(liste[i].id); el[i].dataset.asama = String(liste[i].asama); koy(i, hedef[i]); calis(liste[i].asama, true); };
      const ilk = sakin ? -1 : liste.findIndex((k, i) => adimlar[i].length > 1 && yeniVar(i));
      const sira = liste.map((_, i) => i).filter((i) => i !== ilk && !gelen.current.has(liste[i].id)).sort((a, b) => hedef[b] - hedef[a]);
      const basla = liste.map((_, i) => { const j = sira.indexOf(i); return sakin || j < 0 ? -1 : .3 + j * .55; });
      if (izlenen.current >= liste.length) izlenen.current = 0;
      liste.forEach((_, i) => { if (i === ilk) el[i].dataset.asama = "0"; else if (basla[i] < 0) varis(i); else el[i].dataset.asama = "0"; });
      if (ilk >= 0) {
        izlenen.current = ilk;
        const g = gorulen(ilk);
        koy(ilk, g ? yer(ilk, g - 1) : 0); oynat(ilk);
      } else if (sira.length) izlenen.current = sira[0];
      goster();
      degis = TUR + 2;
      const secKart = (i: number) => { if (i < 0) return; if (oyun && oyun.i !== i) { const e = oyun.i; birak(); varis(e); } izlenen.current = i; degis = t + TUR * 2; goster(); if (!sakin && !durdu.current && adimlar[i].length) { basla[i] = -1; bitti[i] = true; oynat(i, 0); } };
      sec.current = (a) => secKart(liste.findIndex((k) => k.asama === a));
      git.current = (i, n) => { if (sakin) { izlenen.current = i; goster(n); return; } setDur(false); basla[i] = -1; adimaGit(i, n); goster(n); };
      tik = () => {
        liste.forEach((k, i) => {
          if (bitti[i] || oyun?.i === i || t < basla[i]) return;
          const p = Math.min(1, (t - basla[i]) * HIZ * 1.8 / (hedef[i] + .4)), s = hedef[i] * yumusak(p);
          koy(i, s);
          el[i].dataset.asama = String(Math.max(0, DURUS.findLastIndex((d) => d <= s)));
          if (p === 1) varis(i);
        });
        if (oyun) oyunTik();
        else if (liste.length > 1 && t >= degis) { degis = t + TUR; izlenen.current = (izlenen.current + 1) % liste.length; goster(); if (yeniVar(izlenen.current) && bitti[izlenen.current]) oynat(izlenen.current); }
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

  const k = liste[an.kart] ?? liste[0], adim = k?.adimlar?.[an.adim], bu = DURAKLAR[an.asama - 1], kapak = k?.kapak ?? null, yuz = useMemo(() => ({ __html: kartYuzu(kapak) }), [kapak]);
  return (
    <div className={"bant" + (dur ? " dur" : "") + (ornek ? "" : " kendi")} ref={kok}>
      <div className="bant-sahne">
        {ornek && <span className="bant-ornek">Gerçek akış</span>}
        <button type="button" className="bant-dur" aria-label={dur ? "Bandı oynat" : "Bandı durdur"} onClick={() => setDur(!dur)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={dur ? "M5 3l8 5-8 5z" : "M4 3h3v10H4zM9 3h3v10H9z"} /></svg></button>
        <div ref={sahne} dangerouslySetInnerHTML={html} />
        {DURAKLAR.map(([d, ad], i) => (
          <button key={d} type="button" className={`bant-et d-${d}` + (d === "olur" ? " bant-olur" : "") + (an.asama === i + 1 ? " secili" : "")} style={{ left: BANT_ETIKET[d][0] + "%", top: BANT_ETIKET[d][1] + "%" }} onClick={() => sec.current(i + 1)}>
            {d !== "olur" && <i />}<b>{ad}</b>{!!durak?.[d] && durak[d]}
          </button>))}
      </div>
      {k && bu && (
        <div className="bant-alt">
          <svg className="bant-kart" viewBox="-3 -3 96 166" data-asama={an.yolda ? an.asama - 1 : an.asama} data-tur={adim?.tur} aria-hidden="true" dangerouslySetInnerHTML={yuz} />
          <div>
            <b>{k.ad}</b>
            <p>{adim ? <><em className={"tur t-" + adim.tur}>{ADIM_ADI[adim.tur]}</em>{adim.metin}</> : ornek ? `${bu[1]} durağına gidiyor.` : k.not}</p>
            <span className="bant-yol" role="img" aria-label={`${bu[1]} durağında, altı duraktan ${an.asama}.`}>{DURAKLAR.map(([d], i) => <i key={d} className={i < an.asama ? "dolu d-" + d : undefined} />)}</span>
          </div>
        </div>)}
      {!ornek && !!k?.adimlar?.length && (
        <div className="bant-yapilis">
          <h3>Nasıl yapıldı</h3>
          <ol ref={dizi}>{k.adimlar.map((a, i) => (
            <li key={i}><button type="button" aria-current={i === an.adim ? "step" : undefined} onClick={() => git.current(an.kart, i)}><AdimYazisi a={a} /></button></li>))}</ol>
        </div>)}
      {siradaki && <p>{siradaki}</p>}
    </div>
  );
}

/** Bir adımın satırı: durağı, türü, ne yapıldığı ve saati. */
export function AdimYazisi({ a }: { a: Adim }) {
  const [d, ad] = DURAKLAR[a.asama - 1];
  return <><i className={"d-" + d} /><span><small>{ad} · <em className={"tur t-" + a.tur}>{ADIM_ADI[a.tur]}</em>{a.zaman && <time>{a.zaman}</time>}</small>{a.metin}</span></>;
}
