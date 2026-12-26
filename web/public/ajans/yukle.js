/* Ajans ekranının içeriğini girişli adresten getirir, sonra sahneyi ve arayüzü yükler. Bu klasördeki dosyalarda ajans bilgisi yoktur. */
(async () => {
  const yaz = (t) => { document.getElementById('bekle').textContent = t; document.getElementById('panel').hidden = true; document.getElementById('kayitBtn').hidden = true; };
  const betik = (src) => new Promise((tamam, hata) => { const s = document.createElement('script'); s.src = src; s.onload = tamam; s.onerror = hata; document.body.append(s); });
  const ucBoyut = betik('/ajans/three.min.js').catch(() => {});  // gelmezse ekran düz görünümle açılır
  try {
    const y = await fetch('/panel/ajans/veri?tam=1', { cache: 'no-store' });
    if (y.redirected) { location.href = '/giris?sonra=/panel/ajans'; return; }
    if (!y.ok) throw new Error('veri ' + y.status);
    const v = await y.json();
    if (!v.icerik || !v.kayit) { yaz('Ajansın bilgileri henüz gönderilmedi.'); return; }
    Object.assign(window, v.icerik, { AJANS_ILK: v });
    await ucBoyut; await betik('/ajans/sahne.js'); await betik('/ajans/arayuz.js');
  } catch (e) { console.error(e); yaz('Ajans şu an açılamadı. Sayfayı yenile.'); }
})();
