import { EylemFormu, Gonder } from "@/components/Form";
import { alanliOturum } from "@/lib/oturum";
import { davetEt, davetSil, uyeCikar, uyeRolu } from "../eylemler";
import { siteAdresi } from "@/lib/ayar";

const ROL: Record<string, string> = { sahip: "Sahip", yonetici: "Yönetici", uye: "Üye" };

export default async function Ekip() {
  const { db, alan, yonetebilir, kullanici } = await alanliOturum();
  const { data: uyeler } = await db.from("uyeler").select("kullanici, rol, olusturma").eq("calisma_alani", alan.id);
  const ids = (uyeler || []).map((u) => u.kullanici);
  const { data: profiller } = ids.length ? await db.from("profiller").select("id, email, ad").in("id", ids) : { data: [] };
  const p = new Map((profiller || []).map((x) => [x.id, x]));
  const { data: davetler } = yonetebilir
    ? await db.from("davetler").select("id, email, rol, kod, kabul, olusturma").eq("calisma_alani", alan.id).is("kabul", null).order("olusturma", { ascending: false })
    : { data: [] };
  const site = siteAdresi();
  return (
    <>
      <header className="baslik"><h1>Ekip</h1></header>
      <section className="kart">
        <table>
          <thead><tr><th>Kişi</th><th>Rol</th><th /></tr></thead>
          <tbody>
            {(uyeler || []).map((u) => {
              const kisi = p.get(u.kullanici);
              return (
                <tr key={u.kullanici}>
                  <td>{kisi?.ad || "—"}<br /><span className="soluk kucuk">{kisi?.email}</span></td>
                  <td>{yonetebilir && u.rol !== "sahip" ? (
                    <form action={uyeRolu} className="satir">
                      <input type="hidden" name="kullanici" value={u.kullanici} />
                      <select name="rol" defaultValue={u.rol} style={{ width: "auto" }}><option value="uye">Üye</option><option value="yonetici">Yönetici</option></select>
                      <Gonder sinif="dugme ikincil">Kaydet</Gonder>
                    </form>) : ROL[u.rol]}</td>
                  <td>{u.rol !== "sahip" && (yonetebilir || u.kullanici === kullanici.id) && (
                    <form action={uyeCikar}><input type="hidden" name="kullanici" value={u.kullanici} /><Gonder sinif="dugme tehlike">{u.kullanici === kullanici.id ? "Ayrıl" : "Çıkar"}</Gonder></form>)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="soluk kucuk" style={{ marginTop: 10 }}>Üye: hesapları ve takvimi görür, kendi Claude anahtarını üretir (yalnız okuma). Yönetici: bağlantı ekler, ekibi yönetir, planlama izinli Claude anahtarı üretir.</p>
      </section>
      {yonetebilir && (
        <section className="kart yigin">
          <h2>Davet et</h2>
          <EylemFormu eylem={davetEt} dugme="Davet linki oluştur">
            <div className="satir" style={{ alignItems: "flex-end" }}>
              <label style={{ flex: "3 1 240px" }}>E-posta<input type="email" name="email" required /></label>
              <label style={{ flex: "1 1 120px" }}>Rol<select name="rol"><option value="uye">Üye</option><option value="yonetici">Yönetici</option></select></label>
            </div>
          </EylemFormu>
          {(davetler || []).length > 0 && (
            <table>
              <thead><tr><th>Bekleyen davet</th><th>Rol</th><th>Link</th><th /></tr></thead>
              <tbody>{(davetler || []).map((d) => (
                <tr key={d.id}><td>{d.email}</td><td>{ROL[d.rol]}</td><td><span className="kod">{site}/davet/{d.kod}</span></td>
                  <td><form action={davetSil}><input type="hidden" name="id" value={d.id} /><Gonder sinif="dugme tehlike">Sil</Gonder></form></td></tr>))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </>
  );
}
