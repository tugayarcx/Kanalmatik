"use client";
import { useRef, useState } from "react";
import { EN_COK_FOTO, EN_COK_LINK, EN_COK_METIN, FOTO_BAYT } from "@/lib/ekSinir";

type Foto = { dosya: File; url: string };

/** Fotoğrafı tarayıcıda küçültür. Yeniden çizildiği için çekildiği yer gibi gizli bilgiler de gitmez. */
async function kucult(dosya: File): Promise<File> {
  const url = URL.createObjectURL(dosya);
  try {
    const r = new Image(); r.src = url; await r.decode();
    for (const [kenar, kalite] of [[1800, .86], [1600, .78], [1280, .7], [1000, .6]]) {
      const o = Math.min(1, kenar / Math.max(r.naturalWidth, r.naturalHeight)), t = document.createElement("canvas");
      t.width = Math.max(1, Math.round(r.naturalWidth * o)); t.height = Math.max(1, Math.round(r.naturalHeight * o));
      const c = t.getContext("2d")!; c.fillStyle = "#fff"; c.fillRect(0, 0, t.width, t.height); c.drawImage(r, 0, 0, t.width, t.height);
      const b = await new Promise<Blob | null>((ok) => t.toBlob(ok, "image/jpeg", kalite));
      if (b && b.size <= FOTO_BAYT) return new File([b], "foto.jpg", { type: "image/jpeg" });
    }
    throw new Error("büyük");
  } finally { URL.revokeObjectURL(url); }
}

/** İsteğin metni ve ekleri: ürün fotoğrafı, benzeri istenen örnek link, başka yerde hazırlanmış metin ya da .md dosyası. */
export function IstekIcerigi({ etiket, ipucu, satir }: { etiket: string; ipucu: string; satir: number }) {
  const [foto, setFoto] = useState<Foto[]>([]), [linkler, setLinkler] = useState<string[]>([]), [metin, setMetin] = useState<string | null>(null);
  const [uyari, setUyari] = useState(""), [mesgul, setMesgul] = useState(false);
  const giden = useRef<HTMLInputElement>(null), sec = useRef<HTMLInputElement>(null), dosya = useRef<HTMLInputElement>(null);

  // Formla giden alan, ekranda görünen fotoğraflarla hep aynı kalır.
  const koy = (l: Foto[]) => { const d = new DataTransfer(); l.forEach((x) => d.items.add(x.dosya)); giden.current!.files = d.files; setFoto(l); };
  const ekle = async (secilen: File[]) => {
    setUyari(""); setMesgul(true);
    const yeni: Foto[] = [], olmayan: string[] = [], yer = EN_COK_FOTO - foto.length;
    for (const x of secilen.slice(0, yer)) try { const k = await kucult(x); yeni.push({ dosya: k, url: URL.createObjectURL(k) }); } catch { olmayan.push(x.name); }
    koy([...foto, ...yeni]); setMesgul(false);
    setUyari([olmayan.length && `Açılamayan dosya: ${olmayan.join(", ")}. JPG ya da PNG dene.`, secilen.length > yer && `En çok ${EN_COK_FOTO} fotoğraf eklenebilir, fazlası alınmadı.`].filter(Boolean).join(" "));
  };
  const oku = async (x: File | undefined) => {
    if (!x) return;
    setUyari("");
    if (x.size > EN_COK_METIN * 4) return setUyari("Bu dosya çok uzun. Videoyla ilgili kısmını kopyalayıp yapıştır.");
    const y = (await x.text()).trim();
    if (!y || y.includes("\0")) return setUyari("Bu dosyadan yazı okunamadı. .md ya da .txt dene.");
    const hepsi = [metin?.trim(), y].filter(Boolean).join("\n\n");
    setMetin(hepsi.slice(0, EN_COK_METIN));
    if (hepsi.length > EN_COK_METIN) setUyari(`Metnin ilk ${EN_COK_METIN.toLocaleString("tr-TR")} harfi alındı.`);
  };
  const yazisiz = !!metin?.trim() || linkler.some((x) => x.trim());
  return (
    <>
      <label>{etiket}<textarea name="prompt" rows={satir} maxLength={6000} required={!yazisiz} placeholder={yazisiz ? "İstersen boş bırak ya da eklediğinle ilgili not yaz." : ipucu} /></label>
      <div className="ekler" role="group" aria-label="Ekler">
        <div className="ek-dugmeler">
          <button type="button" disabled={mesgul || foto.length >= EN_COK_FOTO} onClick={() => sec.current!.click()}>{mesgul ? "Hazırlanıyor…" : "Ürün fotoğrafı"}</button>
          <button type="button" disabled={linkler.length >= EN_COK_LINK} onClick={() => setLinkler([...linkler, ""])}>Örnek link</button>
          <button type="button" disabled={metin != null} onClick={() => setMetin("")}>Hazır metin</button>
        </div>
        <input ref={giden} type="file" name="foto" multiple hidden />
        <input ref={sec} type="file" accept="image/*" multiple hidden aria-label="Ürün fotoğrafı seç" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ""; if (l.length) ekle(l); }} />
        {foto.length > 0 && <ul className="ek-foto">{foto.map((x, i) => (
          <li key={x.url}><img src={x.url} alt={`Eklenen fotoğraf ${i + 1}`} /><button type="button" aria-label={`Fotoğraf ${i + 1}, çıkar`} onClick={() => { URL.revokeObjectURL(x.url); koy(foto.filter((y) => y !== x)); }}>×</button></li>))}</ul>}
        {linkler.length > 0 && <div className="ek-kutu">
          {linkler.map((x, i) => (
            <div key={i} className="ek-link"><input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" name="link" aria-label={`Örnek link ${i + 1}`} placeholder="Beğendiğin Reels, Shorts ya da sayfa" maxLength={500} value={x} autoFocus={!x} onChange={(e) => setLinkler(linkler.map((y, j) => (j === i ? e.target.value : y)))} />
              <button type="button" aria-label={`Örnek link ${i + 1}, çıkar`} onClick={() => setLinkler(linkler.filter((_, j) => j !== i))}>×</button></div>))}
          <p className="soluk kucuk">Tarzını örnek alırız, videoyu kopyalamayız. Nesini beğendiğini yukarıya yazarsan daha yakın olur.</p>
        </div>}
        {metin != null && <div className="ek-kutu">
          <label>Hazır metin<textarea name="metin" rows={6} maxLength={EN_COK_METIN} value={metin} autoFocus onChange={(e) => setMetin(e.target.value)} placeholder="ChatGPT, Claude ya da Gemini’den aldığın cevabı buraya yapıştır." /></label>
          <div className="ek-dugmeler"><button type="button" onClick={() => dosya.current!.click()}>.md ya da .txt dosyası seç</button><button type="button" onClick={() => setMetin(null)}>Metni çıkar</button></div>
          <input ref={dosya} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden aria-label="Metin dosyası seç" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; oku(x); }} />
        </div>}
        {uyari && <p className="soluk kucuk" role="alert">{uyari}</p>}
      </div>
    </>
  );
}
