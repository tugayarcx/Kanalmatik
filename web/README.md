# Olur (eski adıyla Kanalmatik, çok kullanıcılı sürüm)

Instagram Reels ve YouTube Shorts hesaplarının içerik pilini izleyen, ekipçe kullanılan ve Claude'a bağlanan web uygulaması.
Next.js 16 (Vercel) + Supabase (giriş, veritabanı, RLS). Paylaşım servisi olarak Relay kullanılır.

## Neler var
- **Giriş:** e-posta + şifre ya da e-posta linki (Supabase Auth). İlk kayıt olan kişi platform yöneticisi olur.
- **Ana ekran (/panel, yöneticide /panel/ana):** üyenin kendi markalarının üretim bandı, olur bekleyen videolar, sıradakiler ve kaç gün hazır olduğu. **Videolar (/panel/videolar):** duruma göre süzülür, dokununca açılır. Olur ve Düzelt yalnız platform yöneticisindedir; ajansın onay kapısı ve Müdür notu üyeye hiç gönderilmez (`lib/olur.ts`, `components/olur/`).
- **Görünüm:** Hanken Grotesk, lacivert ve kum; turuncu yalnız "olur" içindir. Renkler `app/globals.css` başında, üst satır `public/ajans/ust.css` içinde. Bant çizimi `lib/bantCizim.ts`, üretilmiş dosyadır.
- **Sohbet (/panel/sohbet):** menüde. Karar bekleyen video ve istekler, hesapların günü ve haftanın planı tek ekranda. `ANTHROPIC_API_KEY` tanımlıysa platform yöneticisi serbest yazabilir: Claude video isteğini taslak olarak yazar, üretime yalnız düğmeyle girer.
- **Çalışma alanı:** her marka/müşteri ayrı alan. Roller: sahip, yönetici, üye. Davet linkiyle ekip.
- **Bağlantılar:** Relay anahtarı (AES-256-GCM ile şifreli saklanır). Kanallar, diller ve bağlı IG/YT hesapları otomatik gelir.
- **Doğrudan bağlantı (`lib/dogrudan.ts`, `0008_dogrudan_baglanti.sql`):** Instagram ve YouTube, Relay olmadan platformun kendi izin sayfasıyla bağlanır. Instagram, Meta'nın Unified Login yolunu kullanır (yeni uygulamalarda Instagram Login kapalı); izinler `INSTAGRAM_AYAR` yapılandırmasındadır. Hesabın son 14 günde çıkan videolarını okur. Oluru verilmiş hazır video, Videolar'da açılıp bu hesaplara planlanır (`lib/yayin.ts`, `0009_dogrudan_yayin.sql`); `/api/cron/yayin` 5 dakikada bir saati gelenleri çıkarır. Cevabı belirsiz kalan paylaşım kendiliğinden yeniden denenmez. Relay hesaplarının planı Relay'dedir. Düğmeler yalnız `INSTAGRAM_ACIK` / `YOUTUBE_ACIK` listesindekilere görünür, değişkenler boşsa sayfa eskisi gibi Relay anahtarı ister.
- **Hesaplar:** her hesap için yatay pil (bugünden itibaren kesintisiz planlı gün), boş günler, hatalar. Takvim: 14 gün.
- **Panel (/admin):** bütün kullanıcılar ve son girişleri, markasız kayıtlar, markalar ve kredileri, bağlantı hataları, son olaylar; yönetici yetkisi verme.
- **Claude (MCP):** `/api/mcp` adresinde MCP sunucusu. Kişisel `km_…` anahtarı ile. Araçlar: `hesaplari_listele`, `takvimi_getir`, `esitle`;
  planlama izinli anahtarda ayrıca `yukleme_linki_al`, `paylasim_planla` (aynı güne çift paylaşım koruması), `paylasim_sil`.
- **İki adres, tek uygulama (`lib/adres.ts`, `proxy.ts`):** Olur (`olur.online`) herkese açıktır; ajans, Panel ve üretim sayfaları orada yoktur (404) ve yönetici yetkisi geçmez. Ajans ayrı adrestedir (`AJANS_ADRES`, virgülle birden çok olabilir; varsayılan `kanalmatik.vercel.app`), yalnız platform yöneticisi girer, kayıt kapalıdır. Listede olmayan her adres Olur sayılır. Oturumlar ayrıdır. `/api/*` iki adreste de aynıdır. Geliştirirken `localhost` ajans, `127.0.0.1` Olur'dur.
- **Üretim:** `uretim` satırı olan alanda Üretim, Konular ve Ajan sayfaları açılır. Ajan durumunu `veri.json` olarak yayınlar, seçimleri ve bekleyen revizeleri `/api/uretim/<alan>` adresinden okur (`0003_uretim.sql`).
- **İstekler ve Marka:** her alan kendi promptlarını yazar; platform yöneticisi kredi sınırıyla onaylamadan ajana verilmez. Ajan `/api/ajan` adresinden (Yönetim'de üretilen anahtarla) onaylı işleri okur, durumu ve harcanan krediyi yazar (`0004_istekler.sql`).
  Aynı adrese `{"islem":"istek","alan":"<alan kimliği>","baslik":"…","prompt":"…","diller":["tr"],"istenen_gun":"YYYY-MM-DD"}` gönderilirse istek **onay bekliyor** olarak eklenir. Anahtar hiçbir isteği onaylayamaz.
  İsteğe en çok 4 fotoğraf, 3 örnek link ve hazır metin (.md/.txt) eklenebilir (`0010_istek_ekleri.sql`). Fotoğraflar tarayıcıda küçültülür, kapalı `istek-ekleri` deposunda durur; ajan `/api/ajan` yanıtındaki `ekler` alanında süreli linklerle okur.
- **Ajans (/panel/ajans):** ajansın izometrik canlı ekranı, yalnız platform yöneticisine; onun ana sayfası burasıdır. Üst satır ve menü (`public/ajans/ust.css`, `lib/menu.ts`) bütün sayfalarda ortaktır. Kodda yalnız çizim vardır (`public/ajans/`); içerik, durum, notlar ve onay bekleyen videolar veritabanından ve herkese kapalı depodan gelir (`0007_ajans.sql`). Ajan `/api/ajans` adresinden notları okur, ekranı günceller ve cevap yazar; not ya da onay ekleyemez.
- **Eşitleme:** panel açılınca 10 dakikadan eski veriler tazelenir; Vercel Cron günde bir kez hepsini eşitler.

## Kurulum
1. **Supabase:** yeni proje aç. SQL Editor'de `supabase/migrations/0001_kanalmatik.sql` dosyasını çalıştır.
   Authentication › URL Configuration: Site URL = Vercel adresin, Redirect URLs'e `https://<adres>/auth/callback` ekle.
2. **Vercel:** bu depoyu içe aktar, **Root Directory = `web`**. Ortam değişkenleri (`.env.example`):
   Supabase değişkenleri Vercel'in Supabase eklentisiyle kendiliğinden gelir; elle eklenecekler:
   `KANALMATIK_SIFRE_ANAHTARI` (`openssl rand -base64 32`), `CRON_SECRET` (`openssl rand -hex 24`).
3. Siteye gir, kayıt ol (ilk hesap yönetici olur), çalışma alanı aç, Bağlantılar'dan Relay anahtarını gir.
4. Claude sayfasından anahtar üret ve adresi Claude'a ekle:
   - claude.ai / masaüstü: Ayarlar › Connectors › Özel bağlayıcı: `https://<adres>/api/mcp/km_…`
   - Claude Code: `claude mcp add --transport http kanalmatik https://<adres>/api/mcp --header "Authorization: Bearer km_…"`
   - Authorization başlığı başka bir anahtarla doluysa (ör. `/api/ajan`): `/api/mcp` adresine `X-Kanalmatik-Anahtar: km_…` başlığı
   - Üretim ajanı: ajan anahtarı ve `X-Kanalmatik-Alan: <alan kimliği>` başlığıyla `/api/mcp`. Yalnız `lib/mcp.ts` içindeki `AJAN_YAYIN_ALANLARI` listesinde çalışır; planlar, silemez

## Geliştirme
```bash
cd web && npm install && cp .env.example .env.local   # değerleri doldur
npm run dev
```

Depo kökündeki statik panel (GitHub Pages) olduğu gibi duruyor; bu uygulama yalnız `web/` klasöründe.
