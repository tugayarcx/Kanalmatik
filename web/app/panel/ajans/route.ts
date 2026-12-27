import { redirect } from "next/navigation";
import { bekleyenSayisi } from "@/lib/istek";
import { AJANS, menuKur, type Baglanti } from "@/lib/menu";
import { oturum } from "@/lib/oturum";
import { uretimVar } from "@/lib/uretim";

export const dynamic = "force-dynamic";

/** Ajans ekranı kendi başına bir sayfadır: üç boyutlu sahne bütün pencereyi kullanır. Burada yalnız iskelet var, içerik girişle okunan veriden gelir. */
const sayfa = (sekmeler: string, menu: string) => `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<title>Ajans | Olur</title>
<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#ffffff">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icon-192.png"><link rel="apple-touch-icon" href="/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Hanken+Grotesk:wght@400..700&display=swap">
<link rel="stylesheet" href="/ajans/ust.css"><link rel="stylesheet" href="/ajans/stil.css">
</head>
<body>
<header class="ust">
  <div class="ust-ic">
    <a class="ad kisa" href="/panel/ajans" aria-label="Olur Ajans"><svg aria-hidden="true" width="70" height="32" viewBox="0 -68 474 216" style="fill:none;stroke-linecap:round;stroke-linejoin:round"><defs><linearGradient id="olur-g" gradientUnits="userSpaceOnUse" x1="14" y1="0" x2="462" y2="0"><stop offset="0" stop-color="#ff7419"/><stop offset=".34" stop-color="#f0560f"/><stop offset=".64" stop-color="#d8261e"/><stop offset="1" stop-color="#ff7419"/></linearGradient></defs><path d="M291.5 56.5C281.5 82.5 279.5 104.5 293.5 108.5C327.5 114.5 381.5 8.5 461.5 -43.5" stroke="url(#olur-g)" stroke-width="14"/><path d="M18 132C96 120 214 116 340 126C290 126 236 130 196 137" stroke="url(#olur-g)" stroke-width="11.2"/><path d="M58 46C34 34 12 56 14 80C16 104 50 106 62 82C70 62 60 44 46 48C58 66 92 60 110 34C130 4 138 -40 122 -46C104 -50 98 20 102 62C105 94 120 104 136 94C152 82 158 62 162 44C155 68 152 98 170 100C190 101 204 72 210 44C203 70 202 100 218 100C236 98 246 66 252 38C254 50 268 54 282 48C272 74 270 96 284 100C318 106 372 0 452 -52" stroke="#14213d" stroke-width="14"/></svg></a>
    <nav class="sekmeler" aria-label="Görünüm">
      ${sekmeler}
    </nav>
    <button id="kayitBtn" class="kayit" type="button" title="Son kaydı şimdi getir"><i></i><span id="kayitYazi">Kayıt okunuyor</span></button>
    ${menu}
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

const bag = (b: Baglanti, sinif = "") => {
  const yol = b.yol.startsWith(AJANS) ? b.yol.slice(AJANS.length) || "#sahne" : b.yol;
  return `<a href="${yol}"${sinif && ` class="${sinif}"`}${yol === "#sahne" ? ' aria-current="page"' : ""}>${b.ad}${b.sayi ? `<span class="ust-sayi">${b.sayi}</span>` : ""}</a>`;
};

export async function GET() {
  const { profil, alan } = await oturum();
  if (!profil?.yonetici) redirect("/panel");
  const [bekleyen, uretim] = await Promise.all([bekleyenSayisi(), alan ? uretimVar(alan.id) : false]);
  const { ust, diger } = menuKur({ admin: true, uretim, ...bekleyen }), toplam = bekleyen.onay + bekleyen.hazir;
  const panel = ust.filter((b) => !b.yol.startsWith(AJANS));
  const html = sayfa(
    [...ust.filter((b) => b.yol.startsWith(AJANS)).map((b) => bag(b)), ...panel.map((b) => bag(b, "gizlenir"))].join("\n      "),
    `<details class="ust-menu"><summary aria-label="Menü${toplam ? `, ${toplam} karar bekliyor` : ""}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/></svg><span class="yz">Menü</span>${toplam ? `<span class="ust-sayi">${toplam}</span>` : ""}</summary><div class="ust-acilan"><div class="ust-dar">${panel.map((b) => bag(b)).join("")}</div>${diger.map((b) => bag(b)).join("")}</div></details>`,
  );
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
