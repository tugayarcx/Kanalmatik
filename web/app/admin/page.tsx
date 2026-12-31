import Link from "next/link";
import { redirect } from "next/navigation";
import { Kabuk } from "@/components/Kabuk";
import { EylemFormu, Gonder } from "@/components/Form";
import { IsKarti, MarkaMetni } from "@/components/Istekler";
import { OnayFormu } from "@/components/OnayFormu";
import { IsKarari } from "@/components/olur/Izle";
import { IS_SUTUNLARI, krediTopla, markaSema, type Is } from "@/lib/istek";
import { AJANS } from "@/lib/menu";
import { oturum } from "@/lib/oturum";
import { yoneticiIstemci } from "@/lib/supabase/admin";
import { ajanAnahtariUret, yoneticilikAyarla } from "../panel/eylemler";
import { markaSonuclandir } from "../panel/istekEylemleri";

const tarih = (s: string | null) => (s ? new Date(s).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" }) : "—");

/** Son girişler Supabase'in kullanıcı kaydındadır. Okunamazsa sayfa yine açılır, yalnız bu sütun boş kalır. */
async function sonGirisler(db: ReturnType<typeof yoneticiIstemci>) {
  try {
    const { data, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
    return error ? null : new Map(data.users.map((u) => [u.id, u.last_sign_in_at ?? null]));
  } catch { return null; }
}

/** Platform yöneticisinin arka odası. Robotlar burada değil, ajans ekranındadır. */
export default async function Panel() {
  const { profil } = await oturum();
  if (!profil?.yonetici) redirect("/panel");
  const db = yoneticiIstemci();
  const [{ data: kisiler }, { data: alanlar }, { data: uyeler }, { data: hesaplar }, { data: bag }, { data: olaylar }, { count: anahtar }, { data: isler }, { data: hazirlar }, { data: taslaklar }, { data: kredi }, { data: ajan }, giris] = await Promise.all([
    db.from("profiller").select("id, email, ad, yonetici, olusturma").order("olusturma", { ascending: false }),
    db.from("calisma_alanlari").select("id, ad, hedef_gun, olusturma").order("olusturma", { ascending: false }),
    db.from("uyeler").select("calisma_alani, kullanici, rol"),
    db.from("hesaplar").select("calisma_alani, platform"),
    db.from("baglantilar").select("calisma_alani, son_senk, son_hata"),
    db.from("olaylar").select("zaman, kaynak, tur, calisma_alani, kullanici, detay").order("zaman", { ascending: false }).limit(40),
    db.from("api_anahtarlari").select("id", { count: "exact", head: true }).is("iptal", null).eq("ajan", false),
    db.from("isler").select(IS_SUTUNLARI).eq("durum", "bekliyor").order("olusturma"),
    db.from("isler").select(IS_SUTUNLARI).eq("durum", "hazir").not("onizleme", "is", null).is("yayin_onayi", null).is("duzeltme", null).order("olusturma"),
    db.from("uretim").select("calisma_alani, marka_taslak").not("marka_taslak", "is", null),
    db.from("kredi_ozeti").select("is_id, calisma_alani, kredi, ses"),
    db.from("api_anahtarlari").select("onek, son_kullanim").eq("ajan", true).is("iptal", null).maybeSingle(),
    sonGirisler(db),
  ]);
  const ad = new Map((alanlar || []).map((a) => [a.id, a.ad]));
  const kisi = new Map((kisiler || []).map((k) => [k.id, k.email]));
  const say = <T,>(l: T[] | null, f: (x: T) => boolean) => (l || []).filter(f).length;
  const harcanan = krediTopla(kredi, "calisma_alani"), isHarcanan = krediTopla(kredi, "is_id"), onay = (isler?.length ?? 0) + (hazirlar?.length ?? 0) + (taslaklar?.length ?? 0);
  const alansiz = (kisiler || []).filter((k) => !k.yonetici && !say(uyeler, (u) => u.kullanici === k.id));
  const sonGiris = (id: string) => giris?.get(id) ?? null;
  const kisiSirasi = [...(kisiler || [])].sort((a, b) => (sonGiris(b.id) ?? "").localeCompare(sonGiris(a.id) ?? ""));
  return (
    <Kabuk>
        <header className="baslik"><h1>Panel</h1><a className="dugme" href={AJANS}>Robotları aç</a></header>
        {onay > 0 && <h2>Onayını bekleyenler</h2>}
        {((isler || []) as Is[]).map((i) => (
          <IsKarti key={i.id} is={i} harcanan={isHarcanan(i.id)} ust={`${ad.get(i.calisma_alani)}, ${kisi.get(i.yazan ?? "") ?? "bilinmiyor"}`}>{!i.onizleme && <p className="olur-not">Onaylarsan Higgsfield kredisi harcanır.</p>}<div className="satir"><OnayFormu id={i.id} sinir={i.kredi_sinir} /></div></IsKarti>))}
        {((hazirlar || []) as Is[]).map((i) => (
          <IsKarti key={i.id} is={i} harcanan={isHarcanan(i.id)} ust={ad.get(i.calisma_alani)}><IsKarari id={i.id} ad={i.baslik} /></IsKarti>))}
        {(taslaklar || []).map((t) => {
          const m = markaSema.parse(t.marka_taslak);
          return (
            <article key={t.calisma_alani} className="kart yigin"><h2>{ad.get(t.calisma_alani)}: marka bilgisi değişti</h2><MarkaMetni m={m} />
              <div className="satir">{([["1", "Onayla", "dugme"], ["0", "Reddet", "dugme tehlike"]] as const).map(([v, d, sinif]) => (
                <form key={v} action={markaSonuclandir}><input type="hidden" name="alan" value={t.calisma_alani} /><input type="hidden" name="kabul" value={v} /><input type="hidden" name="gorulen" value={JSON.stringify(m)} /><Gonder sinif={sinif}>{d}</Gonder></form>))}</div>
            </article>);
        })}
        <section className="ozet">
          <div className="kart"><b>{kisiler?.length ?? 0}</b><span className="soluk">üye</span></div>
          <div className="kart"><b>{alanlar?.length ?? 0}</b><span className="soluk">marka</span></div>
          <div className="kart"><b>{hesaplar?.length ?? 0}</b><span className="soluk">bağlı hesap</span></div>
          <div className="kart"><b>{anahtar ?? 0}</b><span className="soluk">Claude anahtarı</span></div>
          <div className="kart"><b style={{ color: say(bag, (b) => !!b.son_hata) ? "var(--kotu)" : undefined }}>{say(bag, (b) => !!b.son_hata)}</b><span className="soluk">hatalı bağlantı</span></div>
        </section>
        {alansiz.length > 0 && (
          <section className="kart yigin">
            <h2>Markası olmayan kayıtlar</h2>
            <p className="soluk">Kayıt oldular ama henüz bir markaya eklenmediler. Kimseye kendiliğinden yetki verilmez; eklemek için <Link href="/panel/ekip">Ekip</Link> sayfasından davet gönder.</p>
            <ul className="duz">{alansiz.map((k) => <li key={k.id}><b>{k.ad || k.email}</b> <span className="soluk kucuk">{k.ad ? `${k.email}, ` : ""}{tarih(k.olusturma)}</span></li>)}</ul>
          </section>)}
        <section className="kart">
          <h2>Üyeler ve son girişleri</h2>
          {!giris && <p className="soluk">Son girişler şu an okunamadı.</p>}
          <table>
            <thead><tr><th>Kişi</th><th>Son giriş</th><th>Markalar</th><th>Kayıt</th><th>Platform yöneticisi</th></tr></thead>
            <tbody>{kisiSirasi.map((k) => (
              <tr key={k.id}>
                <td>{k.ad || "—"}<br /><span className="soluk kucuk">{k.email}</span></td>
                <td className="kucuk">{tarih(sonGiris(k.id))}</td>
                <td className="kucuk">{(uyeler || []).filter((u) => u.kullanici === k.id).map((u) => `${ad.get(u.calisma_alani)} (${u.rol})`).join(", ") || "—"}</td>
                <td className="soluk kucuk">{tarih(k.olusturma)}</td>
                <td>{k.id === profil.id ? <span className="rozet iyi">sen</span> : (
                  <form action={yoneticilikAyarla}><input type="hidden" name="id" value={k.id} /><input type="hidden" name="deger" value={k.yonetici ? "0" : "1"} />
                    <Gonder sinif={k.yonetici ? "dugme tehlike" : "dugme ikincil"}>{k.yonetici ? "Yetkiyi al" : "Yönetici yap"}</Gonder></form>)}</td>
              </tr>))}</tbody>
          </table>
        </section>
        <section className="kart">
          <h2>Markalar ve kredi</h2>
          <table>
            <thead><tr><th>Ad</th><th>Üye</th><th>Hesap</th><th>Bağlantı</th><th>Görüntü kredisi</th><th>Ses kredisi</th><th>Son eşitleme</th><th>Açılış</th></tr></thead>
            <tbody>{(alanlar || []).map((a) => {
              const b = (bag || []).filter((x) => x.calisma_alani === a.id);
              return (<tr key={a.id}><td>{a.ad}</td><td>{say(uyeler, (u) => u.calisma_alani === a.id)}</td><td>{say(hesaplar, (h) => h.calisma_alani === a.id)}</td>
                <td>{b.length}{b.some((x) => x.son_hata) && <span className="rozet kotu"> hata</span>}</td>
                <td>{harcanan(a.id).goruntu}</td><td>{harcanan(a.id).ses}</td>
                <td className="soluk kucuk">{tarih(b.map((x) => x.son_senk).filter(Boolean).sort().at(-1) ?? null)}</td><td className="soluk kucuk">{tarih(a.olusturma)}</td></tr>);
            })}</tbody>
          </table>
        </section>
        <section className="kart yigin">
          <h2>Üretim ajanı</h2>
          <p className="soluk">{ajan ? `Anahtar ${ajan.onek}… etkin, son okuma ${tarih(ajan.son_kullanim)}.` : "Anahtar yok: ajan alanlardaki istekleri henüz okuyamıyor."} Bu anahtar bütün alanların onaylı isteklerini okur, onaysız olanları göremez.</p>
          <EylemFormu eylem={ajanAnahtariUret} dugme={ajan ? "Yenisini üret, eskisini iptal et" : "Ajan anahtarı üret"} />
        </section>
        <section className="kart">
          <h2>Son olaylar</h2>
          <table>
            <thead><tr><th>Zaman</th><th>Kaynak</th><th>Olay</th><th>Alan</th><th>Kişi</th></tr></thead>
            <tbody>{(olaylar || []).map((o, i) => (
              <tr key={i}><td className="soluk kucuk">{tarih(o.zaman)}</td><td>{o.kaynak}</td><td>{o.tur}</td><td>{o.calisma_alani ? ad.get(o.calisma_alani) : "—"}</td><td className="kucuk">{o.kullanici ? kisi.get(o.kullanici) : "—"}</td></tr>))}</tbody>
          </table>
        </section>
    </Kabuk>
  );
}
