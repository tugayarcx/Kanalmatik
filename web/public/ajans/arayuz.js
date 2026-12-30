/* Ekranın sahne dışındaki her şeyi: panel, notlar, Akış, Kaynaklar, oynatıcı.
   İçerik (EKIP, AKIS, KAYNAKLAR, GUN…) ve ilk durum (AJANS_ILK) yukle.js ile gelir; bu dosyaya ajans bilgisi yazılmaz. */
(() => {
  const $ = (id) => document.getElementById(id);
  /* Kısa öğe kurucu. Metinler hep düz yazı olarak girer, hiçbir değer HTML sayılmaz. */
  function h(ad, o, ...c) {
    const [t, ...s] = ad.split('.'), e = document.createElement(t || 'div'); if (s.length) e.className = s.join(' ');
    for (const [k, v] of Object.entries(o || {})) { if (v == null || v === false) continue; if (k === 'mr') e.style.setProperty('--mr', v); else if (k === 'en') e.style.width = v; else if (k === 'sol') e.style.left = v; else if (k === 'ust') e.style.top = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
    for (const q of c.flat(9)) if (q != null && q !== false) e.append(q.nodeType ? q : String(q)); return e;
  }
  const cizim = (d, s) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 16 16'); e.setAttribute('aria-hidden', 'true'); if (s) e.setAttribute('class', s); const p = document.createElementNS(e.namespaceURI, 'path'); p.setAttribute('d', d); e.append(p); return e; };
  const OK = 'M6 3.5 10.5 8 6 12.5', GERI = 'M4 4l8 8M12 4l-8 8', DON = 'M13 11V7.500A2.500 2.500 0 0 0 10.500 5H3M6 2 3 5l3 3', TIK = 'M3 8.500l3.200 3.200L13 5';

  /* ---------- Durum ---------- */
  const D = { sekme: 'sahne', secili: null, marka: null, takip: null, suz: false, acikKaynak: null, taslak: {}, ref: null };
  const kapaklar = {}; let K = AJANS_ILK.kayit, kayitZamani = AJANS_ILK.kayitZamani, notlar = [], gecici = {}, mudurNotu = null, bagDurum = {}, onaylanan = {}, duzeltilen = new Set(), sonuc = null, bagli = true;
  const ekip = (id) => EKIP.find((e) => e.id === id), marka = (id) => MARKALAR.find((m) => m.id === id);
  const durumOku = (k, m) => { const o = bagDurum[k.id] && bagDurum[k.id][m]; return o ? { d: BAG[o.d] ? o.d : k.h[m].d, t: String(o.t || k.h[m].t) } : k.h[m]; };
  function adBul(id) { if (!id) return 'Müdür'; if (id[1] === '-' && id[0] === 'd') return (marka(id.slice(2)) || {}).ad + ' dolabı'; if (id[1] === '-' && id[0] === 'k') return (KAYNAKLAR.find((k) => k.id === id.slice(2)) || {}).ad; return (ekip(id) || {}).ad || id; }

  /* ---------- Zaman: hep İstanbul saati ---------- */
  const IST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const yerel = (d) => { const p = {}; IST.formatToParts(d).forEach((x) => { p[x.type] = x.value; }); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
  const simdi = () => yerel(new Date()), an = (t) => Date.parse(t.length > 16 ? t : t + ':00+03:00');
  const gunEkle = (g, n) => { const t = new Date(g + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const gunFark = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
  const tarihAd = (g) => +g.slice(8, 10) + ' ' + AY[+g.slice(5, 7) - 1];
  const gunAd = (g) => { const f = gunFark(simdi().slice(0, 10), g); return f === 0 ? 'Bugün' : f === 1 ? 'Yarın' : f === -1 ? 'Dün' : tarihAd(g); };
  const saatAd = (s) => s.slice(0, 5).replace(':', '.');
  const zamanAd = (t) => gunAd(t.slice(0, 10)) + ' ' + saatAd(t.slice(11));
  const kalan = (t) => { const d = Math.round((an(t) - Date.now()) / 6e4); if (d < 1) return 'şimdi'; if (d < 60) return d + ' dakika sonra'; const s = Math.round(d / 60); return s < 24 ? s + ' saat sonra' : Math.round(s / 24) + ' gün sonra'; };
  const sayi = (n) => n == null ? '?' : Number(n).toLocaleString('tr-TR');

  /* Akşam kontrolü gerçekten kurulduysa Müdür bunu durum/mudur belgesine yazar; yazmadıysa ekran "henüz kurulmadı" der. */
  const kontrolVar = () => !!(mudurNotu && mudurNotu.kontrol === true);
  function isler(n, yalniz) {
    const s = simdi(), b = s.slice(0, 10), l = [], gr = {};
    for (const g of [b, gunEkle(b, 1)]) for (const t of GUN.turlar) if ((!t.mudur || kontrolVar()) && (!yalniz || t.marka.includes(yalniz))) l.push({ t: g + 'T' + t.saat, ad: t.ad, ne: t.ne, tur: true });
    for (const y of K.yayin || []) { if (yalniz && y.m !== yalniz) continue; const k = y.t + y.m + y.ad; (gr[k] = gr[k] || { t: y.t, m: y.m, ad: y.ad, dil: [] }).dil.push(y.dil); }
    return l.concat(Object.values(gr)).filter((x) => x.t > s).sort((a, c) => a.t < c.t ? -1 : a.t > c.t ? 1 : 0).slice(0, n);
  }
  const pilSira = () => MARKALAR.filter((m) => !m.bos).map((m) => m.id);
  const gunSayisi = (m) => K.son && K.son[m] ? Math.max(0, gunFark(simdi().slice(0, 10), K.son[m])) : 0;
  function sahneVerisi() {
    const mk = {}; pilSira().forEach((m) => { mk[m] = { gun: gunSayisi(m) }; }); const i = isler(1)[0];
    const iz = K.izlenme && MARKALAR.map((m) => ({ ad: m.ad, renk: m.renk, n: K.izlenme.hesaplar.filter((x) => x.m === m.id).reduce((a, x) => a + (x.n || 0), 0) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
    return { onay: bekleyen().length, marka: mk, kredi: K.kredi, izlenme: iz, siradaki: i && { saat: i.t.slice(11), ad: i.tur ? i.ad : marka(i.m).ad + ' yayını', kalan: kalan(i.t) } };
  }
  /* Kararı verilen sürüm onay beklemez; düzeltmenin yeni sürümü gelince video yeniden listeye girer. */
  const duzeltmede = () => (K.onay || []).filter((x) => duzeltilen.has(x.id + x.surum)), verilen = () => (K.onay || []).filter((x) => onaylanan[x.id + x.surum] && !duzeltilen.has(x.id + x.surum)), bekleyen = () => (K.onay || []).filter((x) => !duzeltilen.has(x.id + x.surum) && !onaylanan[x.id + x.surum]);

  /* ---------- Yüzler ---------- */
  const SUS = {
    mudur: '<path d="M21 41h6l-1 2 1.500 5H20.500L22 43z" fill="#ff7419"/>', ses: '<path d="M9 25a15 15 0 0 1 30 0" fill="none" stroke="#111b32" stroke-width="3"/><rect x="5" y="22" width="6" height="11" rx="3" fill="#111b32"/><rect x="37" y="22" width="6" height="11" rx="3" fill="#111b32"/>',
    gorsel: '<path d="M11 15c0-5 7-7 14-6s12 3 11 6z" fill="#e8434f"/>', kapak: '<path d="M11 16c0-6 6-8 13-8s13 2 13 8z" fill="#5b34d6"/><path d="M10 15h20v3H10z" fill="#5b34d6"/>', yayin: '<path d="M11 16c0-6 6-8 13-8s13 2 13 8z" fill="#f0560f"/><path d="M10 15h20v3H10z" fill="#f0560f"/>', teknik: '<path d="M11 17c0-7 6-9 13-9s13 2 13 9z" fill="#ffc247"/>',
    denetci: '<circle cx="19.500" cy="25" r="5.500" fill="none" stroke="#fff" stroke-width="1.800"/><circle cx="28.500" cy="25" r="5.500" fill="none" stroke="#fff" stroke-width="1.800"/>'
  }; SUS.analist = SUS.denetci;
  function yuz(id) {
    const e = h('span.yuz'), z = (ic, bg) => { e.innerHTML = `<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true" style="stroke:none"><rect width="48" height="48" rx="15" fill="${bg || '#fff0e6'}"/>${ic}</svg>`; return e; };
    if (id && id.startsWith('d-')) { const m = marka(id.slice(2)); return z(`<rect x="13" y="9" width="22" height="30" rx="4" fill="${m.bos ? '#fff' : '#111b32'}"/><rect x="13" y="9" width="22" height="7" rx="3" fill="${m.renk}"/><g fill="${m.bos ? '#c5c9d2' : '#ff7419'}"><rect x="17" y="20" width="14" height="2.500" rx="1"/><rect x="17" y="25" width="10" height="2.500" rx="1"/><rect x="17" y="30" width="14" height="2.500" rx="1"/></g>`); }
    if (id && id.startsWith('k-')) return z('<path d="M14 18h20M14 24h20M14 30h12" stroke="#111b32" stroke-width="3" stroke-linecap="round"/><circle cx="33" cy="31" r="5" fill="#ff7419"/>');
    if (id === 'tugay') return z('<path d="M10 44c1-9 7-12 14-12s13 3 14 12z" fill="#fff"/><circle cx="24" cy="22" r="9" fill="#e3b08a"/><path d="M14.500 21c-1-8 4-11 9.500-11s10.500 3 9.500 11c-2-5-6-5.500-9.500-5.500s-7.500.5-9.500 5.500z" fill="#1d1712"/>', '#ff7419');
    if (id === 'vitrin') return z('<rect x="15" y="8" width="18" height="32" rx="4" fill="#111b32"/><rect x="17" y="12" width="14" height="24" rx="2" fill="#ff7419"/><path d="M22 20v8l6-4z" fill="#111b32"/>');
    if (id === 'onay') return z(`<ellipse cx="24" cy="31" rx="14" ry="7" fill="#fff"/><ellipse cx="24" cy="27" rx="10" ry="6" fill="${bekleyen().length ? '#d8401a' : '#2450c4'}"/><ellipse cx="24" cy="24" rx="10" ry="6" fill="${bekleyen().length ? '#ff7419' : '#7fa2ff'}"/>`);
    const p = (ekip(id) || {}).durum === 'plan', g = p ? '#8d93a1' : '#ff7419';
    return z(`<rect x="23" y="5" width="2" height="7" fill="#8a91a2"/><circle cx="24" cy="5.500" r="2.500" fill="${g}"/><rect x="6" y="20" width="5" height="9" rx="2.500" fill="#cfd3dc"/><rect x="37" y="20" width="5" height="9" rx="2.500" fill="#cfd3dc"/><rect x="9" y="11" width="30" height="28" rx="12" fill="#fff"/><rect x="13" y="17" width="22" height="16" rx="7.500" fill="${p ? '#a9aebb' : '#111b32'}"/><rect x="18" y="21.500" width="4" height="7" rx="2" fill="${p ? '#fff' : g}"/><rect x="26" y="21.500" width="4" height="7" rx="2" fill="${p ? '#fff' : g}"/>${SUS[id] || ''}`, p ? '#eef0f3' : '');
  }

  /* ---------- Panel parçaları ---------- */
  const baslik = (t, k) => h('h3', 0, t, k && h('small', 0, k));
  const nk = (d) => h('i.nk', { 'data-d': d });
  const durumYaz = (d) => h('span.dur.' + d, { title: DURUM[d].aciklama }, DURUM[d].ad);
  function pilListe(liste) {
    return h('ul.piller', 0, liste.map((m) => { const g = gunSayisi(m), hd = 7; return h('li', { mr: marka(m).renk }, h('span.mk', 0, marka(m).ad), h('span.pil' + (g <= 3 ? '.az' : ''), { role: 'img', 'aria-label': g + ' gün dolu' }, Array.from({ length: hd }, (_, i) => h(i < g ? 'i.d' : 'i'))), h('em', 0, g, h('small', 0, ' gün'))); }));
  }
  function isListe(l) { return h('ul.isler', 0, l.map((x) => h('li', x.m ? { mr: marka(x.m).renk } : 0, h('time', 0, saatAd(x.t.slice(11))), h('div', 0, x.tur ? x.ad : h('span.mk', 0, x.ad), h('small', 0, [gunFark(simdi().slice(0, 10), x.t.slice(0, 10)) ? gunAd(x.t.slice(0, 10)) : '', x.tur ? x.ne : 'Yayın, ' + marka(x.m).ad + (x.dil[0] ? ', ' + [...new Set(x.dil)].join(' ve ') : '')].filter(Boolean).join(' · ')))))); }
  function hatListe(l) {
    return h('div.hat', 0, l.map(([ne, kim, alt]) => h('button', { type: 'button', onclick: () => kim === 'veri' ? sec('d-' + (D.marka || 'mt')) : sec(kim) }, kim === 'veri' ? yuz('d-' + (D.marka || 'mt')) : yuz(kim), h('span', 0, h('b', 0, ne), h('small', 0, alt || (kim === 'veri' ? 'Marka dolapları' : ekip(kim).ad))), cizim(OK, 'ok'))));
  }
  const dizin = () => h('div.dizin', 0, ['bagli', 'elle', 'bos', 'yok'].map((d) => h('span', 0, nk(d), BAG[d].ad)));
  function markaSecici(hepsi) { return h('div.secm', { role: 'group', 'aria-label': 'Marka' }, [hepsi && [null, 'Hepsi'], ...MARKALAR.map((m) => [m.id, m.kisa])].filter(Boolean).map(([id, ad]) => h('button', { type: 'button', 'aria-pressed': String((D.marka || null) === id), mr: id && marka(id).renk, onclick: () => markaYap(id) }, id && h('i'), ad))); }
  function kaynakListe(l) {
    return h('ul.kayn', 0, l.map((k) => { const v = D.marka && durumOku(k, D.marka); return h('li', 0, h('button', { type: 'button', onclick: () => sec('k-' + k.id) }, h('b', 0, v && nk(v.d), k.ad, !v && h('span.cok', 0, MARKALAR.map((m) => { const d = durumOku(k, m.id), n = nk(d.d); n.title = m.ad + ': ' + BAG[d.d].ad; return n; }))), v && h('span.t', 0, v.d === 'bagli' || v.d === 'elle' ? v.t : BAG[v.d].ad + (v.t && v.t !== BAG[v.d].ad ? '. ' + v.t : '')), h('span.t', 0, 'Yeri: ' + k.yer))); }));
  }
  function kararlar(e) {
    const l = [['e', 'Kendi karar verir', e.kendi, 'M3 8.500l3.200 3.200L13 5'], ['s', 'Sana sorar', e.sorar, 'M6 6a2 2 0 1 1 2.700 1.900C8.200 8.200 8 8.600 8 9.300M8 12h.01'], ['a', 'Asla', e.asla, 'M4 4l8 8M12 4l-8 8']].filter((x) => x[2]);
    return h('dl.karalar', 0, l.map(([c, ad, t, y]) => h('div.' + c, 0, cizim(y), h('dt', 0, ad), h('dd', 0, t))));
  }

  /* ---------- Notlar ---------- */
  const HAL = { gonderiliyor: ['Gönderiliyor', 'bek'], bekliyor: ['Kaydedildi, Müdür henüz okumadı', 'bek'], iletildi: ['Müdür okudu', ''], ajanda: ['Müdür ekibe iletti', ''], soru: ['Müdür soruyor', 'bek'], yapildi: ['Yapıldı', ''], reddedildi: ['Yapılmadı', 'bek'], hata: ['Gönderilemedi', 'bek'] };
  function tumNotlar() { const g = Object.values(gecici).filter((n) => !notlar.some((q) => q.id === n.id)); return g.concat(notlar).sort((a, b) => a.zaman < b.zaman ? 1 : -1); }
  function notListe(kutu, n) {
    const l = tumNotlar().filter((x) => !kutu || x.kutu === kutu), eski = l.slice(n);
    if (!l.length) return h('p.bos', 0, kutu ? 'Bu kutuya henüz not yazmadın.' : 'Henüz not yok. Bir kutuya dokunup yazınca burada görünür.');
    const yaz = (q) => h('ul.notlar', 0, q.map((x) => { const [ad, c] = HAL[x.durum] || HAL.iletildi; return h('li', 0, h('p', 0, x.metin), h('div.ust2', 0, h('span.hal' + (c ? '.' + c : ''), 0, ad), h('span', 0, x.kutuAd + (x.marka && marka(x.marka) ? ', ' + marka(x.marka).ad : '')), h('span', 0, zamanAd(yerel(new Date(x.zaman)))), x.durum === 'hata' && h('button', { type: 'button', onclick: () => yenidenGonder(x) }, 'Yeniden gönder')), x.cevap && h('div.balon', 0, x.cevap, h('small', 0, 'Müdür' + (x.cevapZaman ? ', ' + zamanAd(yerel(new Date(x.cevapZaman))) : '')))); }));
    return [yaz(l.slice(0, n)), eski.length > 0 && h('details.eski', { open: D.eskiNot ? '' : null, ontoggle: (e) => { D.eskiNot = e.target.open; } }, h('summary', 0, 'Eski notların, ' + eski.length), yaz(eski))];
  }

  /* ---------- Panel içerikleri ---------- */
  function kararOzet() {
    const dz = duzeltmede(), v = verilen(); if (!dz.length && !v.length) return null;
    const l = (q, c, yol, t) => q.map((x) => h('li', 0, h('span.verdi' + c, 0, cizim(yol)), h('div', 0, kisaAd(x), h('small', 0, marka(x.m).ad + (x.dil ? ', ' + x.dil : '') + '. ' + t(x)))));
    return h('section', 0, baslik('Karar verdiklerin'), h('ul.verdiler', 0, l(dz, '.dz', DON, () => 'Düzeltmede, yeni sürümü bekleniyor'), l(v, '', TIK, (x) => 'Olur verdin. ' + onaylanan[x.id + x.surum])));
  }
  function mudurIc() {
    const l = bekleyen(), n = l.length, bos = [...(K.bos || []), ...(K.onay || []).filter((x) => x.gun).map((x) => ({ m: x.m, t: x.gun }))].filter((x) => x.t > simdi()).sort((a, b) => a.t < b.t ? -1 : 1)[0], ilk = n > 8 ? l.slice(0, 6) : l;
    return [
      mudurNotu && mudurNotu.metin && h('div.balon', 0, mudurNotu.metin, h('small', 0, 'Müdür, ' + zamanAd(yerel(new Date(mudurNotu.zaman))))),
      h('div.bekleyen' + (n ? '' : '.yok'), 0, h('b', 0, n), h('strong', 0, n ? 'video onayını bekliyor' : 'Bekleyen video yok'), h('span', 0, bos ? `İlk boş yer: ${marka(bos.m).ad}, ${zamanAd(bos.t)}` : 'Takvimde yakın bir boşluk yok'), n > 0 && h('button.ana', { type: 'button', onclick: () => sec('onay') }, 'İzle ve karar ver')),
      n > 0 && h('ul.kapi', { 'aria-label': 'Onayını bekleyen videolar' }, ilk.map((x) => h('li', 0, h('button', { type: 'button', onclick: () => oynat(x) }, h('i'), h('div', 0, h('span.gizli', 0, 'İzle: '), kisaAd(x), h('small', 0, marka(x.m).ad + (x.dil ? ', ' + x.dil : '') + (yeniSurum(x) ? '. Düzeltmenin yeni sürümü' : '')))))), n > ilk.length && h('li', 0, h('button.hep', { type: 'button', onclick: () => sec('onay') }, h('div', 0, n - ilk.length + ' video daha')))),
      kararOzet(),
      h('section', 0, baslik('Önümüzdeki dolu günler'), pilListe(pilSira())),
      h('section', 0, baslik('Sıradaki işler'), isListe(isler(5, ORNEK[D.marka] ? D.marka : null))),
      izlenmeler(true),
      h('section', 0, baslik('Kalan kredi', 'ayrı ayrı yazılır'), krediler()),
      h('section', 0, baslik('Notların'), notListe(null, 3)),
      h('div.bugun', 0, h('b', 0, 'Müdür kim?'), ekip('mudur').bugun),
      h('p.bos', 0, 'Kayıt: ' + kayitAd() + '. ', h('button', { type: 'button', style: 'text-decoration:underline;text-underline-offset:3px;min-height:32px', onclick: () => tazele(true) }, 'Şimdi yenile'))
    ];
  }
  const okundu = (z) => z ? 'okundu: ' + zamanAd(yerel(new Date(z))) : 'son kayıt';
  const krediler = () => [h('div.krediler', 0, h('div', 0, h('b', 0, sayi(K.kredi.goruntu)), h('span', 0, 'Higgsfield, görüntü'), h('small', 0, okundu(K.kredi.goruntuZaman))), h('div', 0, h('b', 0, sayi(K.kredi.ses)), h('span', 0, 'ElevenLabs, ses'), h('small', 0, okundu(K.kredi.sesZaman)))),
    K.kredi.yenilenme && h('p.bos', 0, `Ses kredisi ${tarihAd(K.kredi.yenilenme)} günü ${sayi(K.kredi.sesToplam)} olarak yenilenir. Bu hesabı öteki işlerin de kullanıyor.`)];

  /* Kanal kanal izlenme: izlenme.py'nin son sayımı. Önceki günün sayısı varsa artış yanına yazılır. */
  function izlenmeler(kisa, tek) {
    const z = K.izlenme; if (!z || !z.hesaplar.length) return null; const m0 = tek || (ORNEK[D.marka] ? D.marka : null), l = z.hesaplar.filter((x) => !m0 || x.m === m0); if (!l.length) return null;
    const top = (q) => q.reduce((a, x) => a + (x.n || 0), 0), art = (q) => q.length && q.every((x) => x.once != null) ? top(q) - q.reduce((a, x) => a + x.once, 0) : 0;
    const hc = (q) => h('td', 0, q.length ? sayi(top(q)) : h('span', 0, 'yok'), art(q) > 0 && h('small', 0, '+' + sayi(art(q)))), yer = (q, y) => q.filter((x) => x.yer === y);
    const enl = l.filter((x) => x.en).sort((a, b) => b.en.n - a.en.n).slice(0, 3);
    return h('section', 0, baslik(kisa ? 'İzlenme' : 'Kanal kanal izlenme', sayi(top(l)) + ' toplam'),
      h('table.izl', 0, h('thead', 0, h('tr', 0, h('th', { scope: 'col' }, h('span.gizli', 0, 'Kanal')), h('th', { scope: 'col' }, 'Instagram'), h('th', { scope: 'col' }, 'YouTube'))),
        h('tbody', 0, MARKALAR.map((m) => [m, l.filter((x) => x.m === m.id)]).filter(([, q]) => q.length).flatMap(([m, q]) => { const dl = [...new Set(q.map((x) => x.dil))];
          return [h('tr.m', { mr: m.renk }, h('th', { scope: 'row' }, h('i'), m.ad), hc(yer(q, 'ig')), hc(yer(q, 'yt'))), ...(kisa || dl.length < 2 ? [] : dl.map((d) => h('tr', 0, h('th', { scope: 'row' }, d), hc(yer(q, 'ig').filter((x) => x.dil === d)), hc(yer(q, 'yt').filter((x) => x.dil === d)))))]; }))),
      !kisa && enl.length > 0 && h('ul.isler.enc', 0, enl.map((x) => h('li', 0, h('time', 0, sayi(x.en.n)), h('div', 0, x.en.ad, h('small', 0, `${marka(x.m).ad}, ${x.dil}, ${x.yer === 'ig' ? 'Instagram' : 'YouTube'}`))))),
      kisa ? h('p.bos', 0, h('button.ince', { type: 'button', onclick: () => sec('analist') }, 'Kanal kanal gör')) : h('p.bos', 0, `Bütün videoların toplamı. Sayım: ${zamanAd(yerel(new Date(z.zaman)))}.` + (l.some((x) => x.once != null) ? ` Yanındaki artış ${tarihAd(z.onceGun)} gününden bu yana.` : '')));
  }
  function tugayIc() { const e = ekip('tugay'); return [h('p.oz', 0, e.is), h('section', 0, baslik('Senden yalnız üç şey beklenir'), h('ul.isler', 0, [['1', 'Bitmiş videoyu izle, “olur” ya da “düzelt” de'], ['2', 'Bir şeyi değiştirmek istersen kutusuna not yaz'], ['3', 'Yeni hedefi Müdür’e söyle']].map(([n, t]) => h('li', 0, h('time', 0, n), h('div', 0, t))))), h('section', 0, baslik('Sana gelen'), hatListe(e.alir)), h('section', 0, baslik('Senden giden'), hatListe(e.verir)), h('div.bugun', 0, h('b', 0, 'Bugün'), e.bugun)]; }
  /* Marka seçimi bekleyen videoyu asla gizlemez: seçili markanınkiler üste gelir, ötekiler altında durur. */
  function kapiListe() {
    const hep = bekleyen(), m = D.marka && marka(D.marka), bu = m ? hep.filter((x) => x.m === m.id) : hep, oteki = hep.filter((x) => !bu.includes(x)); if (!hep.length) return h('p.bos', 0, 'Burada bekleyen video yok.');
    return [bu.length > 0 && h('ul.onaylar', 0, bu.map(onayKart)), oteki.length > 0 && h('p.oteki', 0, bu.length ? 'Öteki markalar' : m.bos ? 'Yeni markanın videosu henüz yok. Öteki markalardan bekleyenler:' : m.ad + ' için bekleyen yok. Öteki markalar:'), oteki.length > 0 && h('ul.onaylar', 0, oteki.map(onayKart))];
  }
  function onayIc() {
    const e = ekip('onay'), dz = duzeltmede(), v = verilen(), ol = (K.onayli || []).filter((x) => !v.some((q) => q.id === x.id));
    return [sonucKutu(), h('p.oz', 0, e.is),
      h('section', 0, baslik('Bekleyen videolar', String(bekleyen().length)), kapiListe()),
      dz.length > 0 && h('section', 0, baslik('Düzeltmede', dz.length + ' video, yeni sürümü bekleniyor'), h('ul.onaylar', 0, dz.map(onayKart))),
      v.length + ol.length > 0 && h('section', 0, baslik('Olur verdiklerin', 'takvimi bekliyor'), v.length > 0 && h('ul.onaylar', 0, v.map(onayKart)), ol.length > 0 && h('ul.isler', 0, ol.map((x) => h('li', 0, h('time', 0, '✓'), h('div', 0, x.ad, h('small', 0, marka(x.m).ad + (x.not ? '. ' + x.not : ''))))))),
      h('div.bugun', 0, h('b', 0, '“Olur” deyince ne olur?'), 'Onayın kaydedilir, Müdür okuyunca ilgili ekibe iletir. ' + okumaAd() + ' Ekip videoyu boş güne koyunca video buradan çıkar.'),
      h('section', 0, baslik('Notların'), notListe('onay', 4))];
  }
  function kapakYeri(x) { const k = h('div.kpk', { mr: marka(x.m).renk }), a = x.kapakAdresi && (kapaklar[x.id + x.surum] ??= x.kapakAdresi); if (a) k.append(h('img', { src: a, alt: '' })); else k.textContent = marka(x.m).ad[0]; return k; }
  const kisaAd = (x) => x.dil ? x.ad.replace(` (${x.dil})`, '') : x.ad;
  function kartNotu(x) { const y = yeniSurum(x), n = y || duzeltilen.has(x.id + x.surum) && duzeltmeNotu(x); return n ? h('p.istedin', 0, y && h('b', 0, 'Yeni sürüm'), 'İstediğin: “' + istenen(n) + '”') : null; }
  function onayKart(x) { return h('li', 0, kapakYeri(x), h('div', 0, h('strong', 0, kisaAd(x)), h('small', 0, marka(x.m).ad + (x.dil ? ', ' + x.dil : '') + (x.gun ? '. Yeri: ' + zamanAd(x.gun).replace(/ /g, '\u00a0') : '')), kartNotu(x)), kararDugme(x, true)); }
  function kararDugme(x, izle) {
    const k = x.id + x.surum, izl = izle && h('button', { type: 'button', onclick: () => oynat(x) }, 'İzle');
    if (duzeltilen.has(k)) return h('div.karar', 0, h('p.verdi.dz', 0, cizim(DON), 'Düzeltmede, yeni sürümü bekleniyor'), izl);
    const duzelt = h('button', { type: 'button', onclick: () => { filmKapat(); D.ref = x.id; sec('onay', { kal: true }); yaziAyarla('“' + x.ad + '” için düzeltme: '); } }, 'Düzelt');
    if (onaylanan[k]) return h('div.karar', 0, h('p.verdi', 0, cizim(TIK), 'Olur verdin. ' + onaylanan[k]), izl, duzelt);
    const o = h('button.o', { type: 'button' }, 'Olur'); let s = 0; o.addEventListener('click', () => { if (!s) { s = setTimeout(() => { s = 0; o.className = 'o'; o.textContent = 'Olur'; }, 5000); o.className = 'emin'; o.textContent = 'Evet, takvime girsin'; return; } clearTimeout(s); onayla(x); });
    return h('div.karar', 0, izl, o, duzelt);
  }
  /* Son kararın sonucu listenin üstünde iki dakika durur: dokununca ne olduğu belli olsun. */
  function sonucYaz(tur, x, hata) { sonuc = { tur, ad: kisaAd(x), hata, an: Date.now() }; hepsiniTazele(); }
  function sonucKutu() {
    if (!sonuc || Date.now() - sonuc.an > 120000) return null; const n = bekleyen().length, kalan = n ? ` Bekleyen ${n} video kaldı.` : ' Bekleyen video kalmadı.';
    return h('div.sonuc.' + sonuc.tur, { role: 'status' }, cizim(sonuc.tur === 'olur' ? TIK : sonuc.tur === 'dz' ? DON : 'M8 4.500v4.200M8 11.500h.01'), h('div', 0, h('b', 0, sonuc.tur === 'olur' ? 'Olur verdin' : sonuc.tur === 'dz' ? 'Düzeltmeye gitti' : 'Gönderilemedi'), '“' + sonuc.ad + '”. ' + (sonuc.tur === 'olur' ? 'Takvime girecek.' + kalan : sonuc.tur === 'dz' ? 'Yeni sürümü gelince burada yeniden olurunu bekler.' + kalan : sonuc.hata)));
  }
  const istenen = (n) => n.metin.replace(/^“[^”]*” için düzeltme:\s*/, '');
  const kararNotu = (x) => notlar.filter((n) => n.video === x.id && n.tur !== 'not').sort((a, b) => a.zaman < b.zaman ? 1 : -1);
  const duzeltmeNotu = (x) => kararNotu(x).find((n) => n.tur === 'duzelt' && n.surum === x.surum);
  /* Düzeltme istenen videonun yeni sürümü geldiyse o düzeltme notu, gelmediyse boş. */
  const yeniSurum = (x) => { const n = kararNotu(x)[0]; return n && n.tur === 'duzelt' && n.surum !== x.surum ? n : null; };
  function vitrinIc() {
    const e = ekip('vitrin'), l = [['ig', 'Instagram'], ['yt', 'YouTube'], ['tt', 'TikTok']], ms = D.marka ? [marka(D.marka)] : MARKALAR;
    return [h('p.oz', 0, e.is), izlenmeler(), ...ms.map((m) => h('section', { mr: m.renk }, h('h3.mk', 0, m.ad), h('ul.kayn', 0, l.map(([id, ad]) => { const v = durumOku(KAYNAKLAR.find((k) => k.id === id), m.id); return h('li', 0, h('button', { type: 'button', onclick: () => sec('k-' + id) }, h('b', 0, nk(v.d), ad), h('span.t', 0, v.t))); })))), dizin(), h('section', 0, baslik('Notların'), notListe('vitrin', 4))];
  }
  function dolapIc(m) {
    const l = KAYNAKLAR.map((k) => [k, durumOku(k, m.id)]), say = (d) => l.filter((x) => x[1].d === d).length, ger = l.length - say('gerekmez') - say('kapali'), b = say('bagli'), e = say('elle');
    return [h('p.oz', 0, m.tanim), m.bos
      ? h('div.bugun', 0, h('b', 0, 'Yeni marka nasıl eklenir?'), 'Bu ' + KAYNAKLAR.length + ' göz dolunca marka banta girer. İlk altısı yeter: kurallar, görünüm, sesler, konu listesi, doğru bilginin kaynağı ve bir Instagram hesabı.')
      : h('section', 0, baslik('Bağlı bilgi', `${b} / ${ger}`), h('div.oran', 0, h('i', { en: b / ger * 100 + '%' }), h('i.e', { en: e / ger * 100 + '%' }), h('i.y', { en: (ger - b - e) / ger * 100 + '%' }))),
    !m.bos && h('section', 0, baslik('Dolu günler'), pilListe([m.id])),
    !m.bos && izlenmeler(false, m.id),
    ...Object.entries(GRUPLAR).map(([g, ad]) => h('section', 0, baslik(ad), h('ul.kayn', 0, l.filter((x) => x[0].grup === g).map(([k, v]) => h('li', 0, h('button', { type: 'button', onclick: () => sec('k-' + k.id) }, h('b', 0, nk(v.d), k.ad), h('span.t', 0, v.d === 'bagli' || v.d === 'elle' ? v.t : BAG[v.d].ad + (v.t && v.t !== BAG[v.d].ad ? '. ' + v.t : '')))))))), dizin(), h('section', 0, baslik('Notların'), notListe('d-' + m.id, 4))];
  }
  function kaynakIc(k) {
    return [h('p.oz', 0, `Nereden gelir: ${k.yer}.`), h('section', 0, baslik('Markalara göre'), h('ul.kayn', 0, MARKALAR.map((m) => { const v = durumOku(k, m.id); return h('li', 0, h('button', { type: 'button', mr: m.renk, onclick: () => sec('d-' + m.id) }, h('b', 0, nk(v.d), m.ad), h('span.t', 0, BAG[v.d].ad + (v.t && v.t !== BAG[v.d].ad ? '. ' + v.t : '')))); }))),
      k.gerek && MARKALAR.some((m) => ['yok', 'bos', 'elle'].includes(durumOku(k, m.id).d) && !m.bos) && h('div.gerek', 0, h('b', 0, 'Bağlamak için: '), k.gerek), k.kim.length > 0 && h('section', 0, baslik('Bu bilgiyi kim kullanır'), hatListe(k.kim.map((q) => [ekip(q).ad, q, ekip(q).is]))), dizin(), h('section', 0, baslik('Notların'), notListe('k-' + k.id, 4))];
  }
  function calisanIc(e) {
    const kay = KAYNAKLAR.filter((k) => k.kim.includes(e.id)), geri = DONUSLER.filter((q) => q.kimden === e.id || q.kime === e.id);
    return [h('p.oz', 0, e.is),
      e.durum === 'plan' && h('div.gerek', 0, h('b', 0, 'Henüz çalışmıyor. '), e.bugun.replace(/^Yok\. /, '')),
      e.id === 'analist' && izlenmeler(),
      e.id === 'muhasebe' && h('section', 0, baslik('Kalan kredi', 'ayrı ayrı yazılır'), krediler()),
      e.id === 'yayin' && h('section', 0, baslik('Dolu günler'), pilListe(pilSira().includes(D.marka) ? [D.marka] : pilSira())),
      e.id === 'denetci' && h('section', 0, baslik('Üç kapısı'), h('ul.isler', 0, AKIS.filter((a) => a.kim).map((a, i) => h('li', 0, h('time', 0, i + 1 + '.'), h('div', 0, a.ad.split(': ')[1][0].toLocaleUpperCase('tr') + a.ad.split(': ')[1].slice(1), h('small', 0, a.is)))))),
      h('section', 0, baslik('Ne alır, kimden?'), hatListe(e.alir)), h('section', 0, baslik('Ne verir, kime?'), hatListe(e.verir)),
      geri.length > 0 && h('section', 0, baslik('İş ne zaman geri döner?'), h('ul.donus.kucuk', 0, geri.map((q) => h('li', 0, cizim(DON), h('span', 0, q.ne))))),
      kay.length > 0 && h('section', 0, baslik('Markalardan aldığı bilgi'), markaSecici(true), kaynakListe(kay), dizin()),
      h('section', 0, baslik('Yetkisi'), kararlar(e)),
      e.durum !== 'plan' && h('div.bugun', 0, h('b', 0, e.durum === 'elle' ? 'Bugün elle yapılıyor' : 'Bugün nasıl yapılıyor?'), e.bugun, e.zaman && h('span', { style: 'display:block;margin-top:6px' }, 'Ne zaman: ' + (e.zamanKurulu && kontrolVar() ? e.zamanKurulu : e.zaman))),
      h('section', 0, baslik('Notların'), notListe(e.id, 4))];
  }

  /* ---------- Paneli çiz ---------- */
  const panel = $('panel'), pBas = $('pBas'), pIc = $('pIc'), dar = matchMedia('(max-width: 639px), (max-width: 899px) and (min-height: 521px)'), gezer = matchMedia('(max-width: 899px), (pointer: coarse)');  // yan duran telefonda kart yerine yan sütun
  function panelCiz(kaydir) {
    const id = D.secili, kay = pIc.scrollTop; panel.dataset.kip = D.takip ? 'takip' : 'normal'; $('yaz').hidden = !!D.takip; const eskiOyn = panel.querySelector('.oynatma'); if (eskiOyn) eskiOyn.remove();
    if (D.takip) { takipCiz(); return; }
    let ad = 'Müdür', alt = 'Tek muhatabın', ic, y = 'mudur';
    if (!id || id === 'mudur') { ic = mudurIc(); if (dar.matches && panel.dataset.hal === 'kapali') { const n = bekleyen().length; alt = n ? n + ' video onayını bekliyor' : 'Her şey yolunda, yazabilirsin'; } }
    else if (id.startsWith('d-')) { const m = marka(id.slice(2)); ad = m.ad; alt = m.bos ? 'Boş dolap, yeri hazır' : m.ekip + ' · ' + m.dil; ic = dolapIc(m); y = id; }
    else if (id.startsWith('k-')) { const k = KAYNAKLAR.find((q) => q.id === id.slice(2)); ad = k.ad; alt = GRUPLAR[k.grup]; ic = kaynakIc(k); y = id; }
    else { const e = ekip(id); ad = e.ad; alt = null; y = id; ic = id === 'tugay' ? tugayIc() : id === 'onay' ? onayIc() : id === 'vitrin' ? vitrinIc() : calisanIc(e); }
    const e = ekip(id); pBas.replaceChildren(yuz(y), h('div', 0, h('h2', 0, ad), alt ? h('p', 0, alt) : h('p', 0, durumYaz(e.durum), ' · ' + (e.no ? e.no + '. sırada' : e.bolum))), ...(id && id !== 'mudur' ? [h('button.geri', { type: 'button', 'aria-label': 'Müdür’e dön', title: 'Müdür’e dön', onclick: () => sec(null) }, cizim(GERI))] : []));
    pIc.replaceChildren(...ic.filter(Boolean)); pIc.scrollTop = kaydir ? 0 : kay; yazHazirla();
  }
  function oneriler(id) {
    if (!id || id === 'mudur') return ['Bugün ne oldu?', 'Bu hafta ne var?']; if (id === 'tugay') return []; if (id === 'onay') return ['Şunu düzelt: ', 'Bundan sonra şöyle olsun: ']; if (id === 'd-ye') return ['Yeni marka ekleyelim: ']; if (id.startsWith('d-')) return ['Eksikleri bağlayalım', 'Şunu değiştir: ']; if (id.startsWith('k-')) return ['Bunu bağlayalım', 'Ne gerekiyor?'];
    return ekip(id).durum === 'plan' ? ['Bunu işe alalım', 'Önce ne gerekiyor?'] : ['Şöyle yapsın: ', 'Neden böyle?'];
  }
  const yazi = $('yazi'), yaziDurum = $('yaziDurum'); let yaziKutu = null;
  function yazHazirla() {
    const id = D.secili || 'mudur'; if (yaziKutu !== id) { if (yaziKutu) D.taslak[yaziKutu] = yazi.value; yaziKutu = id; yazi.value = D.taslak[id] || ''; boyla(); durumSoyle(); }
    const et = id === 'mudur' || id === 'tugay' ? 'Müdür’e yaz' : adBul(id) + ' için not'; $('yaziAd').textContent = et; yazi.placeholder = dar.matches ? et : 'Notunu yaz'; $('oneri').replaceChildren(...oneriler(id).map((t) => h('button', { type: 'button', onclick: () => yaziAyarla(t) }, t.replace(/: $/, '…')))); $('oneri').hidden = !oneriler(id).length;
  }
  function yaziAyarla(t) { if (dar.matches && panel.dataset.hal === 'kapali') halYap('yarim'); yazi.value = t; D.taslak[yaziKutu] = t; boyla(); yazi.focus(); yazi.setSelectionRange(t.length, t.length); }
  function boyla() { yazi.style.height = 'auto'; yazi.style.height = Math.min(148, yazi.scrollHeight) + 'px'; }
  /* Müdür notları belli saatlerde okur (OKUMA, İstanbul saati); saat verilmemişse söz de verilmez. */
  function okumaAd() { const l = typeof OKUMA === 'undefined' ? [] : [...OKUMA].sort(), s = simdi().slice(11); if (!l.length) return 'Müdür bir sonraki çalışmasında okur.'; const b = l.find((x) => x > s); return 'Müdür’ün sıradaki okuması: ' + (b ? 'bugün ' + saatAd(b) : 'yarın ' + saatAd(l[0])) + '.'; }
  function durumSoyle(t, c) { yaziDurum.className = c || (bagli ? '' : 'goster'); yaziDurum.textContent = t || (bagli ? okumaAd() : 'Bağlantı yok. Yazdığın burada durur.'); }

  /* ---------- Seçim ---------- */
  function sec(id, o = {}) {
    if (id === 'mudur' && !o.zorla) id = D.secili === 'mudur' ? null : 'mudur'; if (D.takip) takipBitir(true); const ayni = D.secili === id; D.secili = id; panelCiz(!ayni);
    if (dar.matches) halYap(id || o.ac ? 'yarim' : 'kapali'); if (sahneVar && !(id && id.startsWith('k-'))) Sahne.sec(id, { odak: !o.kal && D.sekme === 'sahne' }); tabloIsaret();
  }
  function markaYap(m) { D.marka = D.marka === m ? null : m; markaCiz(); if (sahneVar) Sahne.marka(D.marka); panelCiz(); if (D.sekme === 'kaynaklar') kaynaklarCiz(); if (sahneVar && D.marka && D.sekme === 'sahne' && !D.secili) Sahne[gezer.matches ? 'goster' : 'odak']('d-' + D.marka); else if (sahneVar && !D.marka && !D.secili && D.sekme === 'sahne' && !gezer.matches) Sahne.sigdir(); }
  function markaCiz() { $('markalar').replaceChildren(h('button', { type: 'button', 'aria-pressed': String(!D.marka), onclick: () => D.marka && markaYap(D.marka) }, 'Hepsi'), ...MARKALAR.map((m) => h('button', { type: 'button', 'aria-pressed': String(D.marka === m.id), mr: m.renk, onclick: () => markaYap(m.id) }, h('i'), h('span.u', 0, m.ad), h('span.k', 0, m.kisa)))); }

  /* ---------- Bir videoyu takip et ---------- */
  let takipSaat = 0;
  function takipBasla(m) {
    D.secili = null; D.takip = m ? { m, i: 0, dur: false } : { m: null }; if (location.hash && location.hash !== '#sahne') location.hash = 'sahne'; if (sahneVar) { Sahne.sec(null, { odak: !m }); Sahne.rehber(m || null); } document.body.classList.add('takipte');
    panelCiz(true); if (dar.matches) halYap(m ? 'takip' : 'yarim'); if (m) adimYap(0);
  }
  function adimYap(i) { const T = D.takip; if (!T || !T.m) return; T.i = Math.max(0, Math.min(AKIS.length - 1, i)); if (sahneVar) Sahne.rehberAdim(T.i); takipCiz(); clearTimeout(takipSaat); if (!T.dur) takipSaat = setTimeout(() => { if (D.takip === T && !T.dur) { if (T.i < AKIS.length - 1) adimYap(T.i + 1); else { T.dur = true; takipCiz(); } } }, AKIS[T.i].kim ? 8200 : 6600); }
  function takipBitir(sessiz) { clearTimeout(takipSaat); D.takip = null; document.body.classList.remove('takipte'); if (sahneVar) Sahne.rehber(null); if (!sessiz) { panelCiz(true); if (dar.matches) halYap('kapali'); if (sahneVar && !gezer.matches) Sahne.sigdir(); } }
  function takipCiz() {
    const T = D.takip, kapat = h('button.geri', { type: 'button', 'aria-label': 'Bitir', onclick: () => takipBitir() }, cizim(GERI));
    const eski = panel.querySelector('.oynatma'); if (eski) eski.remove();
    if (!T.m) { pBas.replaceChildren(yuz('kurgu'), h('div', 0, h('h2', 0, 'Hangisini izleyelim?'), h('p', 0, ORNEK_ALT)), kapat); pIc.replaceChildren(h('div.secenek', 0, ['mt', 'mh', 'hi', 'gu'].map((m) => h('button', { type: 'button', onclick: () => takipBasla(m) }, h('img', { src: KAPAK[m], alt: '' }), h('b', 0, ORNEK[m].ad), h('small', 0, marka(m).ad))))); pIc.scrollTop = 0; return; }
    const o = ORNEK[T.m], a = AKIS[T.i], ad = (q) => q.ad || ekip(q.id).ad; const kim = a.kim || a.id;
    pBas.replaceChildren(yuz(kim), h('div', 0, h('h2', 0, dar.matches ? ad(a) : 'Bir videonun yolu'), h('p', 0, `${T.i + 1} / ${AKIS.length}` + (dar.matches ? ' · ' + o.ad : ' · ' + marka(T.m).ad))), kapat);
    const l = h('ol.adimlar', 0, AKIS.map((q, i) => h('li' + (i < T.i ? '.gecti' : i === T.i ? '.simdi' : '') + (q.kim || q.id === 'onay' ? '.kp' : ''), 0, h('button', { type: 'button', 'aria-current': i === T.i && 'step', onclick: () => adimYap(i) }, ad(q)), h('p', { 'aria-live': i === T.i ? 'polite' : null }, o.adim[q.id]))));
    const kay = pIc.scrollTop, ilk = !pIc.querySelector('.adimlar'); pIc.replaceChildren(h('div.hikaye', 0, h('img', { src: KAPAK[T.m], alt: '' }), h('div', 0, h('strong', 0, o.ad), h('small', 0, `${o.sure} · ${o.kredi} kredisi`), h('small', 0, o.son))), l); pIc.scrollTop = ilk ? 0 : kay; const s = l.querySelector('.simdi'); if (!dar.matches && s) { const r = s.offsetTop - pIc.offsetTop; if (r + s.offsetHeight > pIc.scrollTop + pIc.clientHeight - 20 || r < pIc.scrollTop + 10) pIc.scrollTo({ top: r - 120, behavior: 'smooth' }); }
    panel.append(h('div.oynatma', 0, h('button.ince', { type: 'button', 'aria-label': 'Önceki adım', disabled: T.i === 0, onclick: () => { T.dur = true; adimYap(T.i - 1); } }, 'Geri'), T.i === AKIS.length - 1 ? h('button.ana', { type: 'button', onclick: () => takipBasla(null) }, 'Başka video') : h('button.ana', { type: 'button', onclick: () => { T.dur = false; adimYap(T.i + 1); } }, 'İleri'), h('button.ince', { type: 'button', onclick: () => { T.dur = !T.dur; if (T.dur) { clearTimeout(takipSaat); takipCiz(); } else adimYap(T.i); } }, T.dur ? 'Oynat' : 'Durdur')));
  }

  /* ---------- Telefonda alttan açılan kart ---------- */
  const genisBosluk = () => innerHeight <= 520 ? { ust: 8, alt: 8, sol: 0, sag: 0 } : { ust: innerWidth <= 1180 ? 84 : 40, alt: innerWidth <= 1180 ? 128 : 74, sol: 0, sag: 0 };
  function halYap(x) {
    if (!dar.matches) { panel.dataset.hal = 'acik'; document.documentElement.style.removeProperty('--sh'); if (sahneVar) Sahne.bosluk(genisBosluk(), true); return; }
    const H = $('ana').clientHeight, b = { kapali: 92, takip: Math.min(248, Math.max(240, H * .42)), yarim: Math.round(H * .6), tam: H - 26 }[x] || 92; const eski = panel.dataset.hal; panel.dataset.hal = x; document.documentElement.style.setProperty('--sh', b + 'px'); $('tutamac').setAttribute('aria-expanded', String(x !== 'kapali')); $('tutamac').setAttribute('aria-label', x === 'kapali' ? 'Müdür’ü aç' : 'Kartı kapat');
    if (sahneVar && x !== 'tam') Sahne.bosluk({ ust: x === 'kapali' ? 70 : 6, alt: b, sol: 0, sag: 0 }, !D.secili); if ((eski === 'kapali') !== (x === 'kapali') && !D.takip) panelCiz();
  }
  { const t = $('tutamac'); let y0 = 0, b0 = 0, oyn = false, bs = false; t.addEventListener('pointerdown', (e) => { if (!dar.matches) return; bs = true; oyn = false; y0 = e.clientY; b0 = panel.offsetHeight; t.setPointerCapture(e.pointerId); }); t.addEventListener('pointermove', (e) => { if (!bs) return; const d = y0 - e.clientY; if (!oyn && Math.abs(d) < 6) return; oyn = true; panel.classList.add('surukle'); document.documentElement.style.setProperty('--sh', Math.max(92, Math.min($('ana').clientHeight - 20, b0 + d)) + 'px'); });
    const son = (e) => { if (!bs) return; bs = false; panel.classList.remove('surukle'); if (!oyn) return; const d = y0 - e.clientY, h0 = panel.dataset.hal, s = ['kapali', 'yarim', 'tam'], i = s.indexOf(h0); halYap(s[Math.max(0, Math.min(2, i + (d > 50 ? (d > 260 ? 2 : 1) : d < -50 ? (d < -260 ? -2 : -1) : 0)))]); }; t.addEventListener('pointerup', son); t.addEventListener('pointercancel', son);
    t.addEventListener('click', () => { if (oyn) { oyn = false; return; } halYap(panel.dataset.hal === 'kapali' ? 'yarim' : 'kapali'); }); }

  /* ---------- Not gönderme ---------- */
  const yeniId = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  async function istek(yol, o) {
    const y = await fetch('/panel/ajans/veri' + yol, { cache: 'no-store', ...o }); if (y.redirected) throw new Error('Oturumun kapanmış. Yazını kopyalayıp yeniden gir.');
    const v = await y.json().catch(() => ({})); if (!y.ok) throw new Error(v.hata || 'Biraz sonra yeniden dene.'); return v;
  }
  const notOku = (n) => ({ ...n, kutuAd: n.kutu_ad, cevapZaman: n.cevap_zamani });
  async function notGonder(metin, ek = {}) {
    const kutu = ek.kutu || (yaziKutu === 'tugay' ? 'mudur' : yaziKutu) || 'mudur', v = ek.video, n = { id: yeniId(), kutu, kutuAd: adBul(kutu), marka: v ? v.m : D.marka, metin, zaman: new Date().toISOString(), durum: 'gonderiliyor', tur: ek.tur || 'not', video: v && v.id, surum: v && v.surum };
    return gonder(n);
  }
  async function gonder(n) {
    yazim++; n.durum = 'gonderiliyor'; gecici[n.id] = n; notCiz();
    try { const { not } = await istek('', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kutu: n.kutu, kutu_ad: n.kutuAd, marka: n.marka || null, tur: n.tur, metin: n.metin, video: n.video || null, surum: n.surum || null }) }); yazim++; delete gecici[n.id]; notlar = [notOku(not), ...notlar.filter((q) => q.id !== not.id)]; onaylariCikar(); hepsiniTazele(); notCiz(); return { ok: true }; }
    catch (e) { n.durum = 'hata'; notCiz(); return { hata: e.message }; }
  }
  async function yenidenGonder(x) { const r = await gonder(x); if (r.ok) { durumSoyle('Kaydedildi. ' + okumaAd(), 'iyi'); ucus(); } else durumSoyle('Yine gönderilemedi. ' + r.hata, 'kotu'); }
  /* Bir videonun son sözü geçerlidir: onaydan sonra düzeltme istendiyse onay düşer. Açık düzeltme varken o sürüme yeniden onay verilmez. */
  function onaylariCikar() { onaylanan = {}; duzeltilen = new Set(notlar.filter((n) => n.tur === 'duzelt' && !['yapildi', 'reddedildi'].includes(n.durum)).map((n) => n.video + n.surum)); for (const n of notlar) if (n.tur === 'onay' && n.durum !== 'reddedildi') onaylanan[n.video + n.surum] = n.durum === 'bekliyor' ? 'Onayın kaydedildi.' : n.durum === 'yapildi' ? 'Takvime girdi.' : n.durum === 'ajanda' ? 'Müdür ekibe iletti.' : 'Müdür okudu.'; }
  function ucus() { if (!sahneVar || D.sekme !== 'sahne' || D.takip) return; const g = D.secili; if (dar.matches) halYap('kapali'); Sahne.odak('mudur'); Sahne.ucur('tugay', 'mudur').then(() => setTimeout(() => { if (D.secili !== g || D.takip) return; if (dar.matches) halYap('yarim'); if (g) Sahne.odak(g); else Sahne.sigdir(); }, 1100)); }
  $('oneri').addEventListener('pointerdown', (e) => e.preventDefault()); let gonderiliyor = false;
  $('yaz').addEventListener('submit', async (e) => {
    e.preventDefault(); const m = yazi.value.trim(); if (!m || gonderiliyor) { yazi.focus(); return; }
    gonderiliyor = true; $('gonder').disabled = true; durumSoyle('Gönderiliyor.'); const kutu = yaziKutu, x = kutu === 'onay' && D.ref && m.includes('düzeltme') ? (K.onay || []).find((q) => q.id === D.ref) : null; const r = await notGonder(m, x ? { video: x, tur: 'duzelt' } : {}); if (x && r.ok) sonucYaz('dz', x); gonderiliyor = false; $('gonder').disabled = false;
    if (r.ok) { D.taslak[kutu] = ''; D.ref = null; if (yaziKutu === kutu) { yazi.value = ''; boyla(); } durumSoyle('Kaydedildi. ' + okumaAd(), 'iyi'); yazi.blur(); if (!x) ucus(); } else durumSoyle('Gönderilemedi. ' + r.hata, 'kotu');
  });
  yazi.addEventListener('input', () => { D.taslak[yaziKutu] = yazi.value; boyla(); if (/iyi|kotu/.test(yaziDurum.className)) durumSoyle(); }); yazi.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('yaz').requestSubmit(); } });
  async function onayla(x) {
    const k = x.id + x.surum; onaylanan[k] = 'Gönderiliyor.'; hepsiniTazele(); tazeleKarar(x); const r = await notGonder(`Onaylıyorum: “${x.ad}”${x.dil ? ' (' + marka(x.m).ad + ', ' + x.dil + ')' : ''} takvime girsin.`, { kutu: 'onay', video: x, tur: 'onay' });
    if (!r.ok) { delete onaylanan[k]; for (const [id, n] of Object.entries(gecici)) if (n.tur === 'onay' && n.video === x.id) delete gecici[id]; } sonucYaz(r.ok ? 'olur' : 'hata', x, r.hata); tazeleKarar(x); if (!r.ok) { durumSoyle('Onay gönderilemedi. ' + r.hata, 'kotu'); $('oynatAlt').textContent = 'Onay gönderilemedi. ' + r.hata; }
  }
  function tazeleKarar(x) { if (D.secili === 'onay') panelCiz(); if ($('oynat').open && filmde === x) $('oynatKarar').replaceChildren(...kararDugme(x).childNodes); }
  function notCiz() { const s = {}; tumNotlar().forEach((n) => { if (!['yapildi', 'reddedildi'].includes(n.durum)) s[n.kutu] = (s[n.kutu] || 0) + 1; }); if (sahneVar) Sahne.notlar(s); if (!D.takip) panelCiz(); }

  /* ---------- Oynatıcı: videonun parçalarını kısa süreli linklerden indirip birleştirir ---------- */
  const film = $('film'); let filmde = null, filmNo = 0, filmUrl = null;
  async function oynat(x) {
    const no = ++filmNo; filmde = x; $('oynatAd').textContent = x.ad; $('oynatAlt').textContent = marka(x.m).ad + (x.dil ? ', ' + x.dil : '') + (x.gun ? '. Ayrılan yer: ' + zamanAd(x.gun) : ''); $('oynatKarar').replaceChildren(...kararDugme(x).childNodes); const bk = $('filmBekle'), yz = bk.querySelector('b'), cb = bk.querySelector('u'); bk.hidden = false; cb.style.width = '0'; film.removeAttribute('src'); film.load(); yz.textContent = 'Video getiriliyor'; if (!$('oynat').open) $('oynat').showModal();
    try {
      const v = await istek('?video=' + encodeURIComponent(x.id)); if (no !== filmNo) return; if (v.surum !== x.surum) { yz.textContent = 'Bu video değişti. Kaydı yenileyip yeniden aç.'; tazele(true); return; }
      const p = []; for (const [i, a] of v.parcalar.entries()) { const r = await fetch(a); if (!r.ok) throw new Error('Video şu an getirilemedi. Biraz sonra yeniden dene.'); p.push(await r.blob()); if (no !== filmNo) return; cb.style.width = (i + 1) / v.parcalar.length * 100 + '%'; yz.textContent = `Video getiriliyor, ${(v.boy / 1048576).toFixed(0)} MB`; }
      const b = new Blob(p, { type: 'video/mp4' }); if (b.size !== v.boy) throw new Error('Video eksik geldi. Yeniden dene.'); if (filmUrl) URL.revokeObjectURL(filmUrl); filmUrl = URL.createObjectURL(b); film.src = filmUrl; bk.hidden = true; film.play().catch(() => {});
    } catch (e) { if (no === filmNo) yz.textContent = e instanceof TypeError ? 'Video şu an getirilemedi. Biraz sonra yeniden dene.' : e.message; }
  }
  function filmKapat() { filmNo++; film.pause(); if ($('oynat').open) $('oynat').close(); }
  $('oynatKapat').addEventListener('click', filmKapat); $('oynat').addEventListener('close', () => { filmNo++; film.pause(); }); $('oynat').addEventListener('click', (e) => { if (e.target === $('oynat')) filmKapat(); });
  /* ---------- Kayıt: ajanlar siteye gönderir, sayfa açıkken yarım dakikada bir bakılır ---------- */
  const kayitAd = () => K.zaman ? zamanAd(yerel(new Date(K.zaman))) : 'yok';
  function kayitYaz(hal, t) { $('kayitBtn').dataset.hal = hal; $('kayitYazi').textContent = t; }
  function kayitGoster() { kayitYaz(bagli ? 'canli' : 'kayit', bagli ? 'Kayıt: ' + kayitAd() : 'Bağlantı yok'); }
  function isle(v) {
    const eski = notlar, o = kontrolVar(), once = JSON.stringify([notlar, mudurNotu, bagDurum]); notlar = v.notlar.map(notOku); mudurNotu = v.mudur && typeof v.mudur.metin === 'string' ? v.mudur : null; onaylariCikar(); if (v.kaynak) bagDurum = v.kaynak;
    notlar.forEach((n) => { const e = eski.find((z) => z.id === n.id); if (e && e.durum !== n.durum && n.durum === 'ajanda' && sahneVar && D.sekme === 'sahne' && !D.takip) Sahne.ucur('mudur', n.kutu); });
    if (v.kaynak) KAYNAKLAR.forEach((k) => MARKALAR.forEach((m) => { k.h[m.id] = durumOku(k, m.id); })); if (v.kayit) { K = v.kayit; kayitZamani = v.kayitZamani; }
    if (!v.kayit && once === JSON.stringify([notlar, mudurNotu, bagDurum])) return; hepsiniTazele(); notCiz(); if (o !== kontrolVar() && D.sekme === 'akis') akisCiz(); if (v.kaynak && D.sekme === 'kaynaklar') kaynaklarCiz();
  }
  let okunuyor = false, yazim = 0;  // okuma sürerken not yazıldıysa eski liste yenisini ezmesin
  async function tazele(elle) {
    if (okunuyor) return; okunuyor = true; if (elle) kayitYaz('okuyor', 'Kayıt okunuyor'); const o = bagli, y = yazim;
    try { const v = await istek('?kayit=' + encodeURIComponent(kayitZamani)); if (y === yazim) isle(v); bagli = true; } catch (e) { bagli = false; console.warn(e); } okunuyor = false; kayitGoster(); if (o !== bagli && !/iyi|kotu/.test(yaziDurum.className)) durumSoyle();
  }
  $('kayitBtn').addEventListener('click', () => tazele(true)); setInterval(() => { if (!document.hidden) tazele(); }, 30000); document.addEventListener('visibilitychange', () => { if (!document.hidden) tazele(); });
  function baslikYaz() { const i = isler(1)[0]; $('siradaki').textContent = i ? `Sıradaki: ${saatAd(i.t.slice(11))}, ${i.tur ? i.ad : marka(i.m).ad + ' yayını'}, ${kalan(i.t)}` : ''; }
  function hepsiniTazele() { baslikYaz(); if (sahneVar) Sahne.durum(sahneVerisi()); if (!D.takip) panelCiz(); }

  /* ---------- Akış sayfası ---------- */
  function akisCiz() {
    const s = simdi().slice(11), yz = (t) => ((+t.slice(0, 2)) * 60 + +t.slice(3, 5)) / 14.4 + '%'; const ad = (q) => q.ad || ekip(q.id).ad;
    $('g-akis').replaceChildren(h('h2', 0, 'Bir video fikirden yayına nasıl gider?'), h('p', 0, 'Her çalışan bir öncekinden aldığıyla başlar. Üç yerde Denetçi durdurur, bir yerde sen. Satıra dokununca ayrıntısı açılır.'),
      h('ol.adim', 0, AKIS.map((q, i) => { const e = ekip(q.kim || q.id), al = (e.alir || [])[0]; return h('li' + (q.kim ? '.kp' : q.id === 'onay' ? '.on' : ''), 0, h('span.no', 0, i + 1), h('button', { type: 'button', onclick: () => sec(q.kim || q.id) }, h('b', 0, ad(q)), h('span', 0, q.is || e.is), h('em', 0, h('small', 0, 'Ortaya çıkan'), q.cikti))); })),
      h('h2.bol', 0, 'İş nerede geri döner?'), h('ul.donus', 0, DONUSLER.map((d) => h('li', 0, cizim(DON), h('span', 0, d.ne)))),
      h('h2.bol', 0, 'Bir gün nasıl geçer?'), h('div.gunbant', { role: 'img', 'aria-label': 'Günün turları ve yayın saatleri, aşağıda liste hâlinde' }, h('div.y'), GUN.turlar.map((t) => h('i.t' + (t.mudur ? kontrolVar() ? '.m' : '.m.yok' : ''), { sol: yz(t.saat), title: saatAd(t.saat) + ' ' + t.ad })), GUN.yayinlar.map((y, i) => h('i.p', { sol: yz(y.saat), ust: 48 + 10 * GUN.yayinlar.slice(0, i).filter((q) => q.saat === y.saat).length + 'px', mr: marka(y.marka).renk, title: saatAd(y.saat) + ' ' + marka(y.marka).ad + ', ' + y.ne })), h('i.n' + (s < '05:00' ? '.sola' : s > '19:00' ? '.saga' : ''), { sol: yz(s), 'data-s': 'Şimdi ' + saatAd(s) }), ['00:00', '06:00', '12:00', '18:00'].map((t) => h('span.s', { sol: yz(t) }, saatAd(t)))),
      h('div.dizin', 0, h('span', 0, h('i.nk'), 'Ekip turu'), h('span', 0, h('i.nk', { 'data-d': kontrolVar() ? 'kapali' : 'yok' }), 'Müdür kontrolü' + (kontrolVar() ? '' : ' (henüz kurulmadı)')), MARKALAR.filter((m) => !m.bos).map((m) => h('span.mk', { mr: m.renk }, m.ad + ' yayını'))), h('ul.turlar', 0, GUN.turlar.map((t) => h('li', 0, h('time', 0, saatAd(t.saat)), h('b', 0, t.ad), h('span', 0, t.mudur && !kontrolVar() ? t.yok : t.ne)))),
      h('h2.bol', 0, 'Bugün neredeyiz, hedef ne?'), h('ul.fark', 0, h('li.b', 0, h('span', 0, 'Bugün'), h('span', 0, 'Hedef')), FARK.map(([a, b]) => h('li', 0, h('span', 0, a), h('span', 0, b)))));
  }

  /* ---------- Kaynaklar sayfası ---------- */
  const eksik = (d) => ['yok', 'bos', 'elle'].includes(d);
  function kaynaklarCiz() {
    const ms = MARKALAR.filter((m) => !m.bos), t = { bagli: 0, elle: 0, bos: 0, yok: 0 }; KAYNAKLAR.forEach((k) => ms.forEach((m) => { const d = durumOku(k, m.id).d; if (d in t) t[d]++; })); const top = t.bagli + t.elle + t.bos + t.yok, g = $('g-kaynaklar'), genis = g.clientWidth > 700 || !g.clientWidth && innerWidth > 1100;
    const sz = KAYNAKLAR.filter((k) => !D.suz || (genis || !D.marka ? ms : [marka(D.marka)]).some((m) => eksik(durumOku(k, m.id).d))); const hucre = (k, m) => { const v = durumOku(k, m.id), yz = m.bos && v.d === 'bos' ? 'Yeri hazır' : v.d === 'bagli' || v.d === 'elle' ? v.t : v.t && v.t !== BAG[v.d].ad ? BAG[v.d].ad + '. ' + v.t : BAG[v.d].ad; return h('button', { type: 'button', 'data-d': v.d, 'data-k': k.id, onclick: () => sec('k-' + k.id) }, nk(v.d), h('span', 0, yz)); };
    const kay = g.scrollTop; g.replaceChildren(h('h2', 0, 'Hangi markadan hangi bilgi geliyor?'), h('p', 0, (genis ? 'Her satır bir bilgi, her sütun bir marka. ' : 'Her satır bir bilgi, kareler markaların sırasıyla. ') + 'Bağlı olmayanların da yeri ayrıldı; satıra dokununca ne gerektiği yazar.'),
      h('div.ozet', 0, h('strong', 0, `${top} bilginin ${t.bagli} tanesi bağlı`), h('div.oran', 0, h('i', { en: t.bagli / top * 100 + '%' }), h('i.e', { en: t.elle / top * 100 + '%' }), h('i.y', { en: (t.bos + t.yok) / top * 100 + '%' }))), dizin(),
      h('div.suz', 0, h('div.secm', { style: 'margin:0' }, [[false, 'Bütün bilgiler'], [true, 'Yalnız eksikler']].map(([v, ad]) => h('button', { type: 'button', 'aria-pressed': String(D.suz === v), onclick: () => { D.suz = v; kaynaklarCiz(); } }, ad)))),
      genis ? h('div.tab', { style: 'max-width:none' }, h('table', 0, h('thead', 0, h('tr', 0, h('th', { scope: 'col' }, 'Bilgi'), MARKALAR.map((m) => h('th', { scope: 'col', mr: m.renk }, h('span', 0, h('i'), m.ad))))), h('tbody', 0, Object.entries(GRUPLAR).flatMap(([gr, ad]) => { const l = sz.filter((k) => k.grup === gr); return l.length ? [h('tr.grp', 0, h('th', { colspan: MARKALAR.length + 1, scope: 'colgroup' }, ad)), ...l.map((k) => h('tr', 0, h('th', { scope: 'row' }, k.ad, h('small', 0, k.yer)), MARKALAR.map((m) => h('td', 0, hucre(k, m)))))] : []; }))))
        : h('div.liste', 0, markaSecici(true), Object.entries(GRUPLAR).flatMap(([gr, ad]) => { const l = sz.filter((k) => k.grup === gr); return l.length ? [h('p.grp', 0, ad), kaynakListe(l)] : []; }))); g.scrollTop = kay; tabloIsaret();
  }
  function tabloIsaret() { const k = D.secili && D.secili.startsWith('k-') ? D.secili.slice(2) : null; document.querySelectorAll('td button').forEach((b) => b.classList.toggle('sec', b.dataset.k === k)); }

  /* ---------- Sekmeler ---------- */
  function sekmeYap() {
    const s = { '#akis': 'akis', '#kaynaklar': 'kaynaklar' }[location.hash] || 'sahne'; D.sekme = s; for (const g of ['sahne', 'akis', 'kaynaklar']) $('g-' + g).hidden = g !== s; document.querySelectorAll('.sekmeler a').forEach((a) => a.getAttribute('href') === '#' + s ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (s === 'akis') akisCiz(); if (s === 'kaynaklar') kaynaklarCiz(); if (sahneVar) { Sahne.durdur(s !== 'sahne'); if (s === 'sahne') Sahne.boyut(); } if (s !== 'sahne' && D.takip) takipBitir(true), panelCiz(true); if (dar.matches && !D.takip) halYap('kapali');
  }
  addEventListener('hashchange', sekmeYap);
  const ustMenu = document.querySelector('.ust-menu'); // dışına basınca ya da Escape ile kapanır
  addEventListener('pointerdown', (e) => { if (ustMenu && !ustMenu.contains(e.target)) ustMenu.open = false; }); addEventListener('keydown', (e) => { if (ustMenu && e.key === 'Escape') ustMenu.open = false; });

  /* ---------- Başlangıç ---------- */
  let sahneVar = false;
  async function basla() {
    markaCiz(); kayitGoster(); baslikYaz(); panel.dataset.hal = dar.matches ? 'kapali' : 'acik'; panelCiz(true); const hs = { '#akis': 1, '#kaynaklar': 1 }[location.hash]; if (hs) sekmeYap(); isle(AJANS_ILK);
    const im = {}; await Promise.all([...Object.entries(KAPAK).map(([k, v]) => new Promise((r) => { const i = new Image(); i.onload = () => { im[k] = i; r(); }; i.onerror = r; i.src = v; })), Promise.race([document.fonts ? Promise.all(['500 20px Geist', '700 20px Geist'].map((f) => document.fonts.load(f))).catch(() => {}) : 0, new Promise((r) => setTimeout(r, 2500))])]);
    Sahne.gezme(gezer.matches); try { sahneVar = window.THREE ? Sahne.kur({ kap: $('g-sahne'), tuval: $('tuval'), etiketler: $('etiketler'), imgeler: im, elle: !!window.__elle, canli: sahneVerisi(), bosluk: dar.matches ? { ust: 70, alt: 92 } : genisBosluk(), olay: { sec: (id) => sec(id === D.secili ? null : id) } }) : false; } catch (e) { console.error(e); sahneVar = false; }
    if (!sahneVar) { document.body.classList.add('duz'); $('bekle').textContent = 'Üç boyutlu görünüm bu tarayıcıda açılmadı. Aynı bilgiler Akış ve Kaynaklar sayfalarında.'; if (!location.hash) location.hash = 'akis'; return; }
    $('bekle').classList.add('git'); halYap(dar.matches ? 'kapali' : 'acik'); Sahne.sigdir(true); Sahne.marka(D.marka); if (D.secili) sec(D.secili, { zorla: true }); notCiz(); if (D.sekme !== 'sahne') Sahne.durdur(true);
    new ResizeObserver(() => { if (D.sekme === 'sahne') Sahne.boyut(); }).observe($('g-sahne')); gezer.addEventListener('change', () => { Sahne.gezme(gezer.matches); Sahne.sigdir(true); }); dar.addEventListener('change', () => { halYap(dar.matches ? 'kapali' : 'acik'); panelCiz(true); });
    setInterval(hepsiniTazele, 60000);
  }
  $('takip').addEventListener('click', () => takipBasla(D.marka && ORNEK[D.marka] ? D.marka : null)); $('yaklas').addEventListener('click', () => Sahne.yaklas(1.4)); $('uzaklas').addEventListener('click', () => Sahne.yaklas(1 / 1.4)); $('sigdir').addEventListener('click', () => { if (gezer.matches) return Sahne.genel(); if (D.takip) return Sahne.sigdir(); if (D.secili) sec(null); Sahne.sigdir(); });
  const SIRA = ['tugay', 'mudur', 'marka', 'konu', 'senaryo', 'ses', 'gorsel', 'kurgu', 'kapak', 'denetci', 'onay', 'yayin', 'vitrin', 'analist', 'muhasebe', 'teknik', 'reklam', 'topluluk', 'musteri'];
  addEventListener('keydown', (e) => { if (e.target.closest && e.target.closest('textarea,dialog,input')) return; if (e.key === 'Escape') { if (D.takip) takipBitir(); else if (D.secili) sec(null); } if (D.sekme === 'sahne' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !(e.metaKey || e.ctrlKey || e.altKey)) { const y = e.key === 'ArrowRight' ? 1 : -1; e.preventDefault(); if (D.takip && D.takip.m) { D.takip.dur = true; adimYap(D.takip.i + y); return; } const i = SIRA.indexOf(D.secili); sec(SIRA[(i + y + SIRA.length) % SIRA.length], { zorla: true }); } });
  basla();
  window.__ajans = { D, sec, takipBasla, adimYap, halYap, markaYap };
})();
