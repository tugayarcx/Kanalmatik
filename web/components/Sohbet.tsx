"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { hazirKarar, istekEkle, istekOnayla, istekReddet } from "@/app/panel/istekEylemleri";
import { sohbetSor } from "@/app/panel/sohbetEylemi";
import { revizeIste } from "@/app/panel/uretimEylemleri";
import type { HaftaGunu, HesapSatiri, Kart, SohbetVerisi } from "@/lib/sohbetTipleri";
import { Pil } from "./Pil";

type Mesaj = { ben?: boolean; t: string; kart?: Kart; sonuc?: string; goster?: "hesaplar" | "hafta"; hata?: boolean; gitmedi?: boolean };
type Sekme = "simdi" | "hesaplar" | "hafta";
const HESAP_SORUSU = "Hesaplar ne durumda?", HAFTA_SORUSU = "Bu hafta ne çıkıyor?";

const form = (o: Record<string, string | number | null | undefined>, diller: string[] = []) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) if (v != null) f.set(k, String(v));
  diller.forEach((d) => f.append("dil", d));
  return f;
};
const enAz = (l: HesapSatiri[]) => [...l].sort((a, b) => a.gun - b.gun)[0];

/** Sıradaki karar; karar yoksa ilk çıkacak video ve en zayıf hesap. */
function siradaki(veri: SohbetVerisi, gorulen: Set<string>, ilk: boolean): Mesaj {
  const k = veri.kararlar.find((x) => !gorulen.has(x.id));
  if (k) return { t: `${ilk ? `${veri.selam}. ` : "Sıradaki: "}${k.tur === "hazir" ? `${k.ad} hazır, izler misin?` : `${k.ad} için istek geldi, üretilsin mi?`}`, kart: k };
  if (!ilk) return { t: "Karar bekleyen başka bir şey yok. Aklına bir video gelirse yaz." };
  const z = enAz(veri.hesaplar), v = veri.videolar[0];
  return { t: `${veri.selam}. ${veri.yonetici ? "Karar bekleyen bir şey yok. " : ""}${z ? (z.gun <= 3 ? `En çok ${z.ad} hesabına dikkat et, ${z.gun} gün kaldı. ` : `Bütün hesaplarda en az ${z.gun} gün hazır. `) : ""}${v ? "Sıradaki video bu:" : ""}`.trim(), kart: v };
}

/** Claude'a giden geçmiş: taslaklar da metin olarak eklenir ki "kısalt" gibi istekler anlaşılsın. */
function gecmis(l: Mesaj[]) {
  const s: { ben: boolean; t: string }[] = [];
  for (const m of l) {
    if (m.hata || m.gitmedi) continue;
    const t = (m.t + (m.kart?.tur === "taslak" ? `\n[Taslak: ${JSON.stringify({ baslik: m.kart.ad, prompt: m.kart.metin, ...m.kart.taslak, kredi: m.kart.kredi, sonuc: m.sonuc ?? "onay bekliyor" })}]` : m.kart ? `\n[Gösterilen video: ${m.kart.ad}]` : "")).slice(0, 8000);
    const son = s.at(-1);
    if (son && son.ben === !!m.ben) son.t = `${son.t}\n${t}`.slice(0, 8000); else s.push({ ben: !!m.ben, t });
  }
  const son = s.slice(-21);
  return son.slice(son.findIndex((m) => m.ben));
}

export function Sohbet({ veri, tazeleniyor }: { veri: SohbetVerisi; tazeleniyor?: ReactNode }) {
  const [mesajlar, setMesajlar] = useState<Mesaj[]>(() => [siradaki(veri, new Set(), true)]);
  const [metin, setMetin] = useState(""), [bekle, setBekle] = useState<Kart | null>(null), [mesgul, setMesgul] = useState(false);
  const [sekme, setSekme] = useState<Sekme>("simdi"), [kredi, setKredi] = useState<Record<string, number>>({});
  const liste = useRef<HTMLDivElement>(null), giris = useRef<HTMLTextAreaElement>(null), yuklendi = useRef(false);
  const saklama = `sohbet-${veri.bugun}`;

  // Başka sayfaya gidip dönünce konuşma kaybolmasın. Artık karar beklemeyen kartlar kapanır.
  useEffect(() => {
    try {
      const l: Mesaj[] = JSON.parse(sessionStorage.getItem(saklama) || "[]");
      if (l.length > 1) {
        const acik = new Set(veri.kararlar.map((k) => k.id));
        const eski = l.map((m) => (m.kart && !m.sonuc && ["hazir", "bekliyor"].includes(m.kart.tur) && !acik.has(m.kart.id) ? { ...m, sonuc: "Sonuçlandı" } : m));
        const yeni = siradaki(veri, new Set(eski.flatMap((m) => m.kart?.id ?? [])), false);
        setMesajlar(yeni.kart ? [...eski, yeni] : eski);
      }
    } catch { /* saklama kapalıysa konuşma yalnız bu sayfada yaşar */ }
    yuklendi.current = true;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (yuklendi.current && mesajlar.length > 1) try { sessionStorage.setItem(saklama, JSON.stringify(mesajlar.slice(-40))); } catch { /* üsttekiyle aynı */ }
    if (mesajlar.length > 1 || mesgul) liste.current?.scrollTo({ top: liste.current.scrollHeight });
  }, [mesajlar, mesgul, saklama]);

  const ekle = (...l: Mesaj[]) => setMesajlar((x) => [...x, ...l]);
  const aktif = mesajlar.findLast((m) => m.kart && !m.sonuc)?.kart ?? null;
  const krediOku = (k: Kart) => kredi[k.id] ?? k.kredi ?? 0;

  /** Kararı sunucuya yazar; başarılıysa kartı kapatır ve sıradakini getirir. */
  async function karar(k: Kart, soz: string, sonuc: string, cevap: string, is: () => Promise<{ hata?: string } | undefined | void>) {
    if (mesgul) return;
    setMesgul(true); setBekle(null); setSekme("simdi"); ekle({ ben: true, t: soz });
    const h = await is().then((r) => r?.hata, () => "Kaydedemedim. Bağlantını kontrol edip yeniden dene.");
    setMesgul(false);
    if (h) return ekle({ t: h, hata: true });
    setMesajlar((l) => {
      const yeni = l.map((m) => (m.kart?.id === k.id ? { ...m, sonuc } : m));
      return [...yeni, { t: cevap }, siradaki(veri, new Set(yeni.flatMap((m) => m.kart?.id ?? [])), false)];
    });
  }
  const evet = (k: Kart) => {
    const n = krediOku(k), uretim = `Üretime aldım. ${n ? `En çok ${n} görüntü kredisi harcar.` : "Görüntü kredisi harcamaz."}`;
    if (k.tur === "hazir") return karar(k, "Yayına al", "Onayladın", "Onayını yazdım, yayın sırasına girecek.", () => hazirKarar(k.id, null));
    if (k.tur === "bekliyor") return karar(k, "Üretilsin", "Üretime alındı", uretim, () => istekOnayla(form({ id: k.id, sinir: n })));
    return karar(k, veri.yonetici ? "Üretime al" : "Onaya gönder", veri.yonetici ? "Üretime alındı" : "Onaya gönderildi", veri.yonetici ? uretim : "Onaya gönderdim.",
      () => istekEkle(undefined, form({ alan: k.alan, baslik: k.ad, prompt: k.metin, gun: k.taslak!.gun, sinir: n }, k.taslak!.diller)));
  };
  const reddet = (k: Kart) => karar(k, "Reddet", "Reddettin", "Reddettim, üretilmeyecek.", () => istekReddet(form({ id: k.id })));
  const duzelt = (k: Kart) => { setBekle(k); giris.current?.focus(); };

  async function sor(t: string) {
    const yeni: Mesaj = { ben: true, t }, l = [...mesajlar, yeni];
    setMesajlar(l); setMesgul(true); setSekme("simdi");
    const c = await sohbetSor(gecmis(l)).catch(() => ({ hata: "Cevap gelmedi. Bağlantını kontrol edip yeniden dene." }));
    setMesgul(false);
    if ("hata" in c) { setMesajlar((x) => [...x.map((m) => (m === yeni ? { ...m, gitmedi: true } : m)), { t: c.hata, hata: true }]); setMetin((m) => m || t); return; }
    // Yeni taslak eskisinin yerine geçer.
    setMesajlar((x) => [...(c.kart ? x.map((m) => (m.kart?.tur === "taslak" && !m.sonuc ? { ...m, sonuc: "Yenisi aşağıda" } : m)) : x), { t: c.metin, kart: c.kart, goster: c.goster }]);
    if (c.goster) setSekme(c.goster);
  }

  function soyle(ham: string) {
    const t = ham.trim();
    if (!t || mesgul) return;
    setMetin("");
    const k = bekle;
    if (k && k.tur !== "taslak") {
      const not = t.slice(0, 600);
      return void karar(k, not, "Düzeltmeye gitti", `Düzeltmeyi ${k.ad} için ajana ilettim. Bir sonraki turunda bakar.`,
        () => (k.tur === "hazir" ? hazirKarar(k.id, not) : revizeIste(undefined, form({ alan: k.alan, video: k.id, metin: not }))));
    }
    setBekle(null);
    const q = t.toLocaleLowerCase("tr"), hazir = t === HESAP_SORUSU || t === HAFTA_SORUSU;
    if (hazir || !veri.claude) {
      const z = enAz(veri.hesaplar);
      if (/hesap|durum|kaç gün/.test(q)) { setSekme("hesaplar"); return ekle({ ben: true, t }, { t: z ? `En az içerik ${z.ad} hesabında: ${z.gun} gün.` : "Henüz hesap yok.", goster: "hesaplar" }); }
      if (/hafta|ne çık|takvim/.test(q)) { setSekme("hafta"); return ekle({ ben: true, t }, { t: "Önümüzdeki 7 gün. Resme basınca video açılır, boş kutular boş gün.", goster: "hafta" }); }
      return ekle({ ben: true, t }, { t: "Şu an yalnız düğmelerdeki sorulara cevap verebiliyorum. Video fikrini Menü, Diğer, İstekler sayfasından gönderebilirsin.", hata: true });
    }
    void sor(t);
  }
  const videoAc = (id: string) => {
    const v = veri.videolar.find((x) => x.id === id);
    if (v) { setBekle(null); setSekme("simdi"); ekle({ ben: true, t: `${v.ad} videosunu aç` }, { t: v.not!, kart: v }); }
  };

  const dugmeler = (k: Kart) => (
    <>
      {(k.tur === "taslak" || k.tur === "bekliyor") && veri.yonetici && (
        <div className="kredi"><span>En çok görüntü kredisi</span>
          <button type="button" aria-label="Azalt" onClick={() => setKredi({ ...kredi, [k.id]: Math.max(0, krediOku(k) - 5) })}>−</button>
          <b aria-live="polite">{krediOku(k)}</b>
          <button type="button" aria-label="Artır" onClick={() => setKredi({ ...kredi, [k.id]: Math.min(1000, krediOku(k) + 5) })}>+</button></div>)}
      <div className="karar">
        {k.duzeltilir && <button type="button" className="dugme acik" disabled={mesgul} onClick={() => duzelt(k)}>Düzelt</button>}
        {k.tur === "bekliyor" && <button type="button" className="dugme acik" disabled={mesgul} onClick={() => reddet(k)}>Reddet</button>}
        {k.tur !== "video" && <button type="button" className="dugme" disabled={mesgul} onClick={() => evet(k)}>{k.tur === "hazir" ? "Yayına al" : k.tur === "taslak" && !veri.yonetici ? "Onaya gönder" : "Üretime al"}</button>}
      </div>
    </>
  );
  const gorsel = (k: Kart) => k.video ? <video key={k.video} src={k.video} poster={k.kapak ?? undefined} controls playsInline preload={k.kapak ? "none" : "metadata"} aria-label={k.ad} />
    : k.kapak ? <img src={k.kapak} alt="" /> : <div className="kanca"><span>{k.taslak?.kanca || k.ad}</span></div>;
  const yazi = (k: Kart, H: "h1" | "h2") => (
    <div className="kart-yazi"><H>{k.ad}</H><p className="soluk">{k.alt}{k.not && `. ${k.not}`}</p>
      {k.metin && <p className="prompt">{k.metin}</p>}
      {k.link && <p><a href={k.link} target="_blank" rel="noopener">Önizlemeyi aç</a></p>}</div>
  );
  const hesaplar = <ul className="hesap-liste">{veri.hesaplar.map((h) => (
    <li key={h.id} className={h.gun <= 3 ? "az" : undefined}><span>{h.ad}{h.hata > 0 && <em> {h.hata} hata</em>}</span><b>{h.gun}<small> gün</small></b><Pil gun={h.gun} hedef={h.hedef} /></li>))}</ul>;
  const hafta = <Hafta gunler={veri.hafta} hesaplar={veri.hesaplar} ac={videoAc} />;
  const az = enAz(veri.hesaplar);

  return (
    <div className="sohbet">
      <section className="yazisma" aria-label="Sohbet">
        {az && <div className="yazisma-ust"><button type="button" className="cip" disabled={mesgul} onClick={() => { setBekle(null); soyle(HESAP_SORUSU); }}>{az.gun <= 3 && <i />}En az {az.gun} gün</button>{tazeleniyor}</div>}
        <div className="mesajlar" ref={liste} role="log" aria-label="Mesajlar">
          {mesajlar.map((m, i) => (
            <div key={i} className={"mesaj-satiri" + (m.ben ? " ben" : "")}>
              <p className={"balon" + (m.hata ? " hata" : "")}>{m.t}</p>
              {m.kart && <article className="ic-kart">{gorsel(m.kart)}{yazi(m.kart, "h2")}{m.sonuc ? <p className="sonuc">{m.sonuc}</p> : m.kart === aktif && dugmeler(m.kart)}</article>}
              {m.kart && m.sonuc && <p className="sonuc yalniz-genis">{m.kart.ad}: {m.sonuc}</p>}
              {m.goster && <div className="ic-kart">{m.goster === "hesaplar" ? hesaplar : hafta}</div>}
            </div>))}
          {mesgul && <div className="mesaj-satiri"><p className="balon yaziyor" role="status" aria-label="Yazıyor"><i /><i /><i /></p></div>}
        </div>
        <div className="alt">
          <div className="oneriler">{bekle
            ? <button type="button" className="cip" onClick={() => setBekle(null)}>Vazgeç</button>
            : [HESAP_SORUSU, HAFTA_SORUSU].map((t) => <button key={t} type="button" className="cip" disabled={mesgul} onClick={() => soyle(t)}>{t}</button>)}</div>
          <Yazma metin={metin} setMetin={setMetin} giris={giris} mesgul={mesgul} gonder={() => soyle(metin)} yer={bekle ? `${bekle.ad}: ne değişsin?` : veri.claude ? "Fikrini yaz ya da sor" : "Hesapları ya da haftayı sor"} />
        </div>
      </section>
      <section className="sahne-alani" aria-label="Ayrıntı">
        <div className="sekmeler">{([["simdi", "Şimdi"], ["hesaplar", "Hesaplar"], ["hafta", "Hafta"]] as const).map(([k, ad]) => <button key={k} type="button" aria-pressed={sekme === k} onClick={() => setSekme(k)}>{ad}</button>)}</div>
        {sekme === "simdi" ? (aktif
          ? <div className="simdi"><div className="sahne">{gorsel(aktif)}</div><div className="simdi-yan">{yazi(aktif, "h1")}{dugmeler(aktif)}</div></div>
          : <div className="sahne bitti"><h1>Bugünlük bu kadar.</h1></div>)
          : <div className="genis">{sekme === "hesaplar" ? hesaplar : hafta}</div>}
      </section>
    </div>
  );
}

function Hafta({ gunler, hesaplar, ac }: { gunler: HaftaGunu[]; hesaplar: HesapSatiri[]; ac: (id: string) => void }) {
  return (
    <ul className="hafta">{gunler.map((g) => (
      <li key={g.iso}><span className="gun"><b>{g.no}</b> {g.ad}</span>
        {g.hucre.map((h, i) => {
          const ad = `${hesaplar[i].ad}, ${g.no} ${g.ad}: ${h ? `${h.ad}${h.saat ? ` ${h.saat}` : ""}${h.hata ? ", hata verdi" : ""}` : "boş"}`;
          const sinif = "hucre-kutu" + (h ? h.hata ? " hatali" : " dolu" : "");
          return h?.kart ? <button key={i} type="button" className={sinif} title={ad} aria-label={ad} onClick={() => ac(h.kart!)}>{h.kapak && <img src={h.kapak} alt="" loading="lazy" />}</button>
            : <span key={i} className={sinif} title={ad} role="img" aria-label={ad} />;
        })}</li>))}
    </ul>
  );
}

/** Yazı kutusu. Tarayıcı sesi yazıya çevirebiliyorsa mikrofon da görünür. */
function Yazma({ metin, setMetin, giris, mesgul, gonder, yer }: { metin: string; setMetin: (t: string) => void; giris: React.RefObject<HTMLTextAreaElement | null>; mesgul: boolean; gonder: () => void; yer: string }) {
  const [ses, setSes] = useState<"yok" | "hazir" | "dinliyor">("yok"), tanima = useRef<any>(null);
  useEffect(() => {
    const S = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!S) return;
    const t = (tanima.current = new S());
    t.lang = "tr-TR"; t.interimResults = true;
    t.onresult = (e: any) => setMetin(Array.from(e.results as ArrayLike<any>, (r) => r[0].transcript).join(""));
    t.onend = () => setSes("hazir");
    t.onerror = (e: any) => setSes(e.error === "not-allowed" || e.error === "service-not-allowed" ? "yok" : "hazir");
    setSes("hazir");
    return () => t.abort();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const bas = () => { if (ses === "dinliyor") return tanima.current.stop(); try { tanima.current.start(); setSes("dinliyor"); } catch { /* zaten dinliyor */ } };
  const yolla = (e: FormEvent) => { e.preventDefault(); if (ses === "dinliyor") tanima.current.abort(); gonder(); };
  return (
    <form className="yazma" onSubmit={yolla}>
      <textarea ref={giris} rows={1} aria-label="Mesajın" value={metin} maxLength={4000} placeholder={ses === "dinliyor" ? "Dinliyorum" : yer} onChange={(e) => setMetin(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) yolla(e); }} />
      {ses !== "yok" && <button type="button" className="mikrofon" aria-label={ses === "dinliyor" ? "Dinlemeyi durdur" : "Sesle yaz"} aria-pressed={ses === "dinliyor"} onClick={bas}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg></button>}
      <button type="submit" className="gonder" aria-label="Gönder" disabled={mesgul || !metin.trim()}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
    </form>
  );
}
