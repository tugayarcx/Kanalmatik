import { redirect } from "next/navigation";
import { oturum } from "@/lib/oturum";

export const dynamic = "force-dynamic";

/** Ajans ekranı kendi başına bir sayfadır: üç boyutlu sahne bütün pencereyi kullanır. Burada yalnız iskelet var, içerik girişle okunan veriden gelir. */
const SAYFA = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<title>Ajans | Kanalmatik</title>
<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#ffffff">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon-192.png"><link rel="apple-touch-icon" href="/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/ajans/stil.css">
</head>
<body>
<header class="ust">
  <div class="ust-ic">
    <a class="ad" href="/panel" aria-label="Kanalmatik paneline dön"><svg aria-hidden="true" width="32" height="20" viewBox="0 0 32 20"><rect width="28" height="20" rx="6" fill="#07190f"/><rect x="29.5" y="6.5" width="2.5" height="7" rx="1.25" fill="#07190f"/><rect x="4" y="4" width="5.5" height="12" rx="2" fill="#00ee7b"/><rect x="11.2" y="4" width="5.5" height="12" rx="2" fill="#00ee7b"/></svg><span>Kanalmatik</span></a>
    <nav class="sekmeler" aria-label="Görünüm">
      <a href="#sahne" aria-current="page">Ajans</a>
      <a href="#akis">Akış</a>
      <a href="#kaynaklar">Kaynaklar</a>
    </nav>
    <button id="kayitBtn" class="kayit" type="button" title="Son kaydı şimdi getir"><i></i><span id="kayitYazi">Kayıt okunuyor</span></button>
  </div>
</header>
<main id="ana">
  <section id="g-sahne" class="gorunum sahne" aria-label="Ajansın canlı görünümü">
    <canvas id="tuval" aria-hidden="true"></canvas>
    <div id="etiketler"></div>
    <div class="baslik"><h1>Ajans çalışıyor</h1><p id="siradaki"></p></div>
    <div class="alt">
      <button id="takip" class="ana" type="button"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.6v10.8L13 8z"/></svg>Bir videoyu takip et</button>
      <div id="markalar" class="markalar" role="group" aria-label="Marka seç"></div>
    </div>
    <div class="yakin">
      <button id="uzaklas" type="button" aria-label="Uzaklaş"><svg viewBox="0 0 16 16"><path d="M3 8h10"/></svg></button>
      <button id="yaklas" type="button" aria-label="Yaklaş"><svg viewBox="0 0 16 16"><path d="M3 8h10M8 3v10"/></svg></button>
      <button id="sigdir" type="button" aria-label="Hepsini göster"><svg viewBox="0 0 16 16"><path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3"/></svg></button>
    </div>
    <p class="dipnot">Bant temsilidir, sayılar gerçek kayıtlardan gelir.</p>
    <p id="bekle" class="bekle" role="status">Ajans açılıyor</p>
  </section>
  <section id="g-akis" class="gorunum okuma" aria-label="Akış" hidden></section>
  <section id="g-kaynaklar" class="gorunum okuma" aria-label="Kaynaklar" hidden></section>
  <aside id="panel" data-hal="kapali" aria-label="Ayrıntı">
    <button id="tutamac" type="button" aria-expanded="false" aria-controls="pIc"><span class="cizgi"></span></button>
    <header id="pBas"></header>
    <div id="pIc" tabindex="-1"></div>
    <form id="yaz" autocomplete="off">
      <div id="oneri" class="oneri"></div>
      <label for="yazi" id="yaziAd">Müdür’e yaz</label>
      <div class="kutu">
        <textarea id="yazi" rows="1" maxlength="1800" placeholder="Notunu yaz"></textarea>
        <button id="gonder" class="ana" type="submit" aria-label="Gönder"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3.2M3.6 7.4 8 3l4.4 4.4"/></svg></button>
      </div>
      <p id="yaziDurum" role="status" aria-live="polite"></p>
    </form>
  </aside>
</main>
<dialog id="oynat" aria-labelledby="oynatAd">
  <div class="oynat-ic">
    <div class="ekran"><video id="film" playsinline controls></video><div id="filmBekle"><b></b><i><u></u></i></div></div>
    <div class="oynat-yan">
      <h2 id="oynatAd"></h2>
      <p id="oynatAlt"></p>
      <div id="oynatKarar" class="karar"></div>
      <button id="oynatKapat" class="ince" type="button">Kapat</button>
    </div>
  </div>
</dialog>
<script src="/ajans/yukle.js"></script>
</body>
</html>`;

export async function GET() {
  const { profil } = await oturum();
  if (!profil?.yonetici) redirect("/panel");
  return new Response(SAYFA, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
