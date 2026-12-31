/* İzometrik ajans sahnesi. three.js çizer, isim etiketleri HTML düğmeleridir.
   Dışarıya: Sahne.kur, sec, marka, rehber, rehberAdim, yaklas, sigdir, bosluk, durum, boyut, notlar */
const Sahne = (function () {
  const T = window.THREE;
  const K2 = Math.SQRT2, YX = 0.40825, YY = 0.8165;           // izometrik izdüşüm katsayıları
  const RENK = { beyaz: '#ffffff', kar: '#f7f8fa', bulut: '#e8eaef', tas: '#cdd1d9', gri: '#9da3b0', murekkep: '#1d2d52', koyu: '#14213d', neon: '#ff7419', yesil: '#f0560f', turuncu: '#e5311f', iyi: '#7fa2ff' };
  const KAPI_YERI = { kapi1: 1, kapi2: 1, kapi3: 1 };

  let kap, tuval, etiketKap, olay = {}, cizer, sahne, kamera, dunya, saat = 0, sonAn = 0, calisiyor = false, elle = false;
  let en = 0, boy = 0, dar = false, bos = { ust: 0, alt: 0, sol: 0, sag: 0 };
  let odalar = {}, dolaplar = {}, kartlar = [], yol, istasyon = [], izler = [], kemerler = [], telefonlar = null, engel = null, ledler = null;
  let secili = null, uzeri = null, markaSec = null, rehberDurum = null, azHareket = false, giris = 0;
  let etiketler = {}, notSayisi = {}, canli = { onay: 0 }, imgeler = {}, temizlenecek = [];
  const kam = { x: 0, z: 0, o: 12, hx: 0, hz: 0, ho: 12, kirli: true };
  const uv = (x, y, z) => [(x - z) / K2, (x + z) * YX - y * YY];
  const xz = (u, v) => [(u * K2 + v / YX) / 2, (v / YX - u * K2) / 2];
  const kis = (a, x, b) => Math.max(a, Math.min(b, x));
  const yum = (x) => (x = kis(0, x, 1), x * x * (3 - 2 * x));
  const geri = (x) => { x = kis(0, x, 1); const c = 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  /* ---------- Geometri ---------- */
  const sekiller = new Map();
  const sekil = (k, f) => { let g = sekiller.get(k); if (!g) { g = f(); if (g.index) g = g.toNonIndexed(); sekiller.set(k, g); } return g; };
  function kutuGeo(w, h, d, r, s) {
    r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
    return sekil('k' + [w, h, d, r, s].map((q) => q.toFixed(3)).join(), () => {
      const n = s * 2 + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), p = g.attributes.position.array, m = g.attributes.normal.array;
      const y = .5 / n, b = [w / 2 - r, h / 2 - r, d / 2 - r];
      for (let i = 0; i < p.length; i += 3) {
        const a = [0, 1, 2].map((j) => { const q = p[i + j], z = Math.abs(q) - y; return z > 1e-6 ? Math.sign(q) * z : 0; });
        const l = Math.hypot(a[0], a[1], a[2]) || 1;
        for (let j = 0; j < 3; j++) { a[j] /= l; const q = p[i + j]; m[i + j] = a[j]; p[i + j] = b[j] * Math.sign(q) + a[j] * r; }
      }
      return g;
    });
  }
  function plakaGeo(w, d, h, R, b) {
    return sekil('p' + [w, d, h, R, b].map((q) => q.toFixed(3)).join(), () => {
      const s = new T.Shape(), x = w / 2 - b, z = d / 2 - b, r = Math.max(.02, R - b), P = Math.PI;
      s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.absarc(x - r, -z + r, r, -P / 2, 0); s.lineTo(x, z - r); s.absarc(x - r, z - r, r, 0, P / 2);
      s.lineTo(-x + r, z); s.absarc(-x + r, z - r, r, P / 2, P); s.lineTo(-x, -z + r); s.absarc(-x + r, -z + r, r, P, P * 1.5);
      const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, h - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 7 });
      g.rotateX(-P / 2); g.translate(0, b, 0); g.deleteAttribute('uv'); return g;
    });
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S1 = new T.Vector3(1, 1, 1), C = new T.Color(), N3 = new T.Matrix3();

  /* Parçaları tek örgüde toplar: çizim sayısı az kalsın diye. */
  class Yapi {
    constructor() { this.p = []; this.n = []; this.c = []; }
    ekle(g, x, y, z, renk, rx = 0, ry = 0, rz = 0, s = 1) {
      M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), typeof s === 'number' ? S1.clone().multiplyScalar(s) : S1.clone().set(s[0], s[1], s[2]));
      N3.getNormalMatrix(M); C.set(renk);
      const a = g.attributes.position.array, b = g.attributes.normal.array, m = M.elements, q = N3.elements;
      for (let i = 0; i < a.length; i += 3) {
        const X = a[i], Y = a[i + 1], Z = a[i + 2], u = b[i], v = b[i + 1], w = b[i + 2];
        this.p.push(m[0] * X + m[4] * Y + m[8] * Z + m[12], m[1] * X + m[5] * Y + m[9] * Z + m[13], m[2] * X + m[6] * Y + m[10] * Z + m[14]);
        const nx = q[0] * u + q[3] * v + q[6] * w, ny = q[1] * u + q[4] * v + q[7] * w, nz = q[2] * u + q[5] * v + q[8] * w, l = Math.hypot(nx, ny, nz) || 1;
        this.n.push(nx / l, ny / l, nz / l); this.c.push(C.r, C.g, C.b);
      }
      return this;
    }
    kutu(x, y, z, w, h, d, renk, r = .08, ry = 0, s = 1) { return this.ekle(kutuGeo(w, h, d, r, s), x, y + h / 2, z, renk, 0, ry, 0); }
    plaka(x, y, z, w, d, h, renk, R = .9, b = .1) { return this.ekle(plakaGeo(w, d, h, R, b), x, y, z, renk); }
    sil(x, y, z, r1, r2, h, renk, seg = 20, rx = 0, rz = 0) { return this.ekle(sekil('s' + [r1, r2, h, seg], () => new T.CylinderGeometry(r1, r2, h, seg)), x, y + (rx || rz ? 0 : h / 2), z, renk, rx, 0, rz); }
    kure(x, y, z, r, renk, s = 1) { return this.ekle(sekil('o' + r, () => new T.SphereGeometry(r, 20, 14)), x, y, z, renk, 0, 0, 0, s); }
    halka(x, y, z, r, k, renk, rx = Math.PI / 2, ry = 0) { return this.ekle(sekil('h' + [r, k], () => new T.TorusGeometry(r, k, 8, 36)), x, y, z, renk, rx, ry, 0); }
    geo() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      temizlenecek.push(g); return g;
    }
    mat(golge = true) { const m = new T.Mesh(this.geo(), mat.tas); m.castShadow = golge; m.receiveShadow = true; return m; }
    isik() { return new T.Mesh(this.geo(), mat.isik); }
  }
  let mat;
  function malzemeler() {
    mat = {
      tas: new T.MeshLambertMaterial({ vertexColors: true }),
      isik: new T.MeshBasicMaterial({ vertexColors: true }),
      cam: new T.MeshBasicMaterial({ color: '#e2e7f2', transparent: true, opacity: .34, depthWrite: false, side: T.DoubleSide }),
      hayalet: new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .42, depthWrite: false }),
      gola: new T.ShadowMaterial({ color: '#162443', opacity: .13 })
    };
  }

  /* ---------- Tuval dokuları ---------- */
  const F = (p, k = 500) => `${k} ${p}px Geist, "Helvetica Neue", Arial, sans-serif`;
  function tuvalYap(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function doku(c, mip = true) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (!mip) { t.generateMipmaps = false; t.minFilter = T.LinearFilter; } temizlenecek.push(t); return t; }
  function yk(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function sigan(g, s, w) { if (g.measureText(s).width <= w) return s; while (s.length > 1 && g.measureText(s + '…').width > w) s = s.slice(0, -1); return s.trimEnd() + '…'; }
  function satirla(g, s, w) { const k = s.split(' '), a = []; let q = ''; for (const c of k) { const y = q ? q + ' ' + c : c; if (g.measureText(y).width > w && q) { a.push(q); q = c; } else q = y; } if (q) a.push(q); return a; }
  function duzlem(w, h, m) { const g = new T.PlaneGeometry(w, h); temizlenecek.push(g); return new T.Mesh(g, m); }

  /* ---------- Bant yolu ---------- */
  function yolYap(kose, R) {
    const p = []; const it = (x, z) => p.push({ x, z });
    it(kose[0][0], kose[0][1]);
    for (let i = 1; i < kose.length - 1; i++) {
      const [ax, az] = kose[i - 1], [bx, bz] = kose[i], [cx, cz] = kose[i + 1];
      const d1 = Math.hypot(bx - ax, bz - az), d2 = Math.hypot(cx - bx, cz - bz), r = Math.min(R, d1 / 2, d2 / 2);
      const ux = (bx - ax) / d1, uz = (bz - az) / d1, wx = (cx - bx) / d2, wz = (cz - bz) / d2;
      const px = bx - ux * r, pz = bz - uz * r;
      for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI / 2, s = Math.sin(a), c = 1 - Math.cos(a); it(px + ux * r * s + wx * r * c, pz + uz * r * s + wz * r * c); }
    }
    it(kose[kose.length - 1][0], kose[kose.length - 1][1]);
    let s = 0; p.forEach((q, i) => { if (i) s += Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z); q.s = s; });
    p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.nx = -(b.z - a.z) / l; q.nz = (b.x - a.x) / l; });
    return { p, boy: s };
  }
  function yolda(y, s) {
    s = kis(0, s, y.boy); let i = 1; while (i < y.p.length - 1 && y.p[i].s < s) i++;
    const a = y.p[i - 1], b = y.p[i], f = (s - a.s) / ((b.s - a.s) || 1); return [a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f];
  }
  function enYakin(y, x, z) { let e = 0, m = 1e9; for (let s = 0; s <= y.boy; s += .1) { const [a, b] = yolda(y, s), d = (a - x) ** 2 + (b - z) ** 2; if (d < m) { m = d; e = s; } } return e; }
  /* Kesiti yol boyunca sürer. uvOlc: s'nin doku ölçeği */
  function serit(y, kesit, uvOlc = 1, dx = 0, dz = 0) {
    const poz = [], nor = [], u = [], ad = [];
    for (let i = 1; i < y.p.length; i++) {
      const a = y.p[i - 1], b = y.p[i]; if (b.s - a.s < 1e-4) continue;
      for (let k = 1; k < kesit.length; k++) {
        const [o1, h1] = kesit[k - 1], [o2, h2] = kesit[k];
        const P = [[a, o1, h1, 0], [b, o1, h1, 0], [b, o2, h2, 1], [a, o1, h1, 0], [b, o2, h2, 1], [a, o2, h2, 1]].map(([q, o, h, v]) => [q.x + q.nx * o + dx, h, q.z + q.nz * o + dz, q.s / uvOlc, v]);
        const e1 = [P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]], e2 = [P[2][0] - P[0][0], P[2][1] - P[0][1], P[2][2] - P[0][2]];
        let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map((q) => q / l);
        for (const q of P) { poz.push(q[0], q[1], q[2]); nor.push(...n); u.push(q[3], q[4]); }
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(poz, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); temizlenecek.push(g); return g;
  }

  /* Işık akan çizgi: yerdeki izler ve havadaki bağlar bununla çizilir. */
  const zaman = { value: 0 };
  function akim(renk, guc = 1, sik = 9, hiz = .22, zemin = .34, uc) {
    const m = new T.ShaderMaterial({
      uniforms: { renk: { value: new T.Color(renk) }, uc: { value: new T.Color(uc || renk) }, t: zaman, guc: { value: guc }, sik: { value: sik }, hiz: { value: hiz }, zemin: { value: zemin } }, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 renk,uc; uniform float t,guc,sik,hiz,zemin; varying vec2 vU;
        void main(){ float f=fract(vU.x/sik-t*hiz); float p=smoothstep(.62,.985,f)*(1.-smoothstep(.985,1.,f)); vec3 c=mix(mix(vec3(1.),renk,zemin),uc,p); gl_FragColor=vec4(c,guc*mix(.8,1.,p));
        #include <colorspace_fragment>
        }`
    });
    temizlenecek.push(m); return m;
  }

  /* ---------- Robot ---------- */
  function robot(o = {}) {
    const g = new T.Group(), hay = o.hayalet, R = (r) => hay ? '#b9bec8' : r;
    const gv = new Yapi();
    gv.ekle(sekil('gvd', () => { const p = [[0, 0], [.34, .02], [.5, .12], [.6, .34], [.62, .62], [.56, .92], [.44, 1.12], [.24, 1.22], [0, 1.24]].map((q) => new T.Vector2(q[0], q[1])); return new T.LatheGeometry(p, 24); }), 0, .16, 0, R(o.govde || RENK.murekkep));
    gv.sil(0, 1.34, 0, .16, .18, .22, R('#8a91a2'), 14);
    if (!hay) {
      gv.kutu(0, 1.02, .5, .34, .1, .1, RENK.neon, .04);
      if (o.kravat) { gv.ekle(sekil('krv', () => new T.ConeGeometry(.13, .55, 4)), 0, .78, .56, RENK.neon, Math.PI + .14, Math.PI / 4, 0, [1, 1, .5]); gv.kutu(0, 1.05, .5, .2, .14, .14, RENK.neon, .04); }
      if (o.onluk) gv.kutu(0, .42, .42, .74, .62, .3, o.onluk, .14);
    }
    const gvm = new T.Mesh(gv.geo(), hay ? mat.hayalet : mat.tas); gvm.castShadow = !hay; g.add(gvm);

    const kafa = new T.Group(); kafa.position.y = 1.98;
    const k = new Yapi();
    k.kutu(0, -.44, 0, 1.24, .92, 1.02, R(RENK.beyaz), .36, 0, 2);
    k.kutu(0, -.29, .42, 1.0, .6, .24, R(RENK.koyu), .2, 0, 2);
    k.sil(.66, 0, 0, .2, .2, .14, R('#dfe2e8'), 18, 0, Math.PI / 2); k.sil(-.66, 0, 0, .2, .2, .14, R('#dfe2e8'), 18, 0, Math.PI / 2);
    k.sil(0, .46, 0, .035, .035, .34, R('#8a91a2'), 8);
    if (o.kulaklik) { k.halka(0, .06, 0, .7, .07, RENK.koyu, 0, 0); k.sil(.72, 0, 0, .27, .27, .2, RENK.koyu, 20, 0, Math.PI / 2); k.sil(-.72, 0, 0, .27, .27, .2, RENK.koyu, 20, 0, Math.PI / 2); }
    if (o.bere) { k.ekle(sekil('bere', () => new T.SphereGeometry(.62, 20, 12)), .08, .46, -.04, '#e8434f', 0, 0, -.16, [1, .34, .95]); }
    if (o.kasket) { k.ekle(sekil('ksk', () => new T.SphereGeometry(.64, 20, 12, 0, 6.3, 0, 1.6)), 0, .34, 0, o.kasket, 0, 0, 0, [1, .5, .88]); k.kutu(0, .32, .6, .8, .08, .46, o.kasket, .03); }
    const km = new T.Mesh(k.geo(), hay ? mat.hayalet : mat.tas); km.castShadow = !hay; kafa.add(km);
    const gz = new Yapi();
    if (o.gozluk) { gz.halka(.24, 0, .56, .19, .035, RENK.beyaz, 0); gz.halka(-.24, 0, .56, .19, .035, RENK.beyaz, 0); }
    gz.kutu(.24, -.12, .53, .15, .24, .06, hay ? '#7f8695' : RENK.neon, .06); gz.kutu(-.24, -.12, .53, .15, .24, .06, hay ? '#7f8695' : RENK.neon, .06);
    const goz = gz.isik(); kafa.add(goz);
    const an = new T.Mesh(sekil('ant', () => new T.SphereGeometry(.11, 14, 10)), new T.MeshBasicMaterial({ color: hay ? '#b9bec8' : RENK.neon })); an.position.y = .86; temizlenecek.push(an.material); kafa.add(an);
    g.add(kafa);

    const kg = sekil('kol', () => { const c = new T.CapsuleGeometry(.13, .56, 4, 12); c.translate(0, -.34, 0); return c; });
    const kr = new Yapi().ekle(kg, 0, 0, 0, R(o.govde || RENK.murekkep)).ekle(sekil('el', () => new T.SphereGeometry(.16, 12, 10)), 0, -.72, 0, R(RENK.beyaz)).geo();
    const kol = [-1, 1].map((y) => { const m = new T.Mesh(kr, hay ? mat.hayalet : mat.tas); m.position.set(.6 * y, 1.22, .06); m.rotation.set(-1.15, 0, -.12 * y); g.add(m); return m; });
    if (o.olcek) g.scale.setScalar(o.olcek);
    return { g, kafa, goz, anten: an, kol, faz: Math.random() * 9, hayalet: hay };
  }

  /* ---------- Kutucuk (oda) ---------- */
  const YB = 7.6, DH = 2.7;                                     // taban genişliği, duvar yüksekliği
  function oda(id, x, z, o = {}) {
    const e = EKIP.find((q) => q.id === id), plan = e.durum === 'plan', w = o.w || YB, d = o.d || YB;
    const g = new T.Group(); g.position.set(x, o.y || 0, z);
    const s = new Yapi(), n = new Yapi();
    if (plan) {
      const c = tuvalYap(512, 512), k = c.getContext('2d'); k.fillStyle = 'rgba(255,255,255,.75)'; yk(k, 10, 10, 492, 492, 56); k.fill(); k.setLineDash([26, 20]); k.lineWidth = 7; k.lineCap = 'round'; k.strokeStyle = '#a9aebb'; k.stroke();
      const p = duzlem(w, d, new T.MeshBasicMaterial({ map: doku(c), transparent: true, depthWrite: false })); p.rotation.x = -Math.PI / 2; p.position.y = .05; g.add(p); temizlenecek.push(p.material);
    } else {
      s.plaka(0, 0, 0, w, d, .5, RENK.beyaz, .95, .1);
      s.kutu(0, .5, -d / 2 + .3, w - .7, DH, .3, RENK.beyaz, .1);
      s.kutu(-w / 2 + .3, .5, 0, .3, DH, d - .7, RENK.beyaz, .1);
      s.kutu(.15, .5, .15, w - 1.1, .06, d - 1.1, '#eef0f4', .03);
    }
    const r = { id, e, g, x, z, y: o.y || 0, w, d, plan, s, n, canli: 0, etkin: 0, anim: [], yuk: 0, hedefYuk: 0 };
    if (!plan && o.ekran !== false) {
      const c = tuvalYap(416, 200); r.ekran = { c, g: c.getContext('2d'), t: doku(c, false) };
      s.kutu(.5, .78, -d / 2 + .5, 4.7, 2.28, .16, RENK.koyu, .1);
      const m = new T.MeshBasicMaterial({ map: r.ekran.t }); temizlenecek.push(m);
      const p = duzlem(4.42, 2.06, m); p.position.set(.5, 1.92, -d / 2 + .595); g.add(p); r.ekranYuz = p;
    }
    return r;
  }
  function odaBitir(r) {
    if (r.s.p.length) { const m = r.s.mat(!r.plan); if (r.plan) m.material = mat.hayalet; r.g.add(m); }
    if (r.n.p.length) r.g.add(r.n.isik());
    if (!r.plan) {
      const L = new Yapi(); L.kutu(0, .13, r.d / 2 + .015, r.w - 1.9, .2, .09, '#ffffff', .04); L.kutu(r.w / 2 + .015, .13, 0, .09, .2, r.d - 1.9, '#ffffff', .04);
      r.lamba = new T.Mesh(L.geo(), new T.MeshBasicMaterial({ color: r.e.durum === 'elle' ? '#ffc247' : RENK.iyi })); temizlenecek.push(r.lamba.material); r.g.add(r.lamba);
    }
    const c = tuvalYap(256, 256), k = c.getContext('2d');
    k.strokeStyle = RENK.neon; k.lineWidth = 9; yk(k, 14, 14, 228, 228, 34); k.stroke(); k.fillStyle = 'rgba(255,116,25,.12)'; k.fill();
    r.halka = duzlem(r.w + 1.3, r.d + 1.3, new T.MeshBasicMaterial({ map: doku(c), transparent: true, opacity: 0, depthWrite: false })); r.halka.rotation.x = -Math.PI / 2; r.halka.position.y = .03; r.halka.visible = false; temizlenecek.push(r.halka.material);
    r.dis = new T.Group(); r.dis.position.set(r.x, r.y, r.z); r.dis.add(r.halka); dunya.add(r.dis);
    dunya.add(r.g); odalar[r.id] = r; return r;
  }
  function masa(r, x, z, w = 3.5, d = 1.35, renk = RENK.beyaz) {
    r.s.kutu(x, .5, z, w, 1.05, d - .3, '#f1f3f6', .1); r.s.kutu(x, 1.5, z, w + .25, .16, d, renk, .07); r.n.kutu(x, .78, z + d / 2 - .13, w - .9, .07, .05, RENK.neon, .02);
  }
  function yerlestir(r, rb, x, z, ry = 0, y = .5) { rb.g.position.set(x, y, z); rb.g.rotation.y = ry; r.g.add(rb.g); (r.robotlar = r.robotlar || []).push(rb); r.taban = y; return rb; }

  /* Her çalışanın eşyaları */
  const ESYA = {
    marka(r) {
      masa(r, .7, 1.1); yerlestir(r, robot({ onluk: '#dfe2e8' }), .7, -.5);
      const rk = MARKALAR.map((m) => m.renk);
      r.s.kutu(-2.85, .5, -.2, 1.1, 2.2, 3.6, '#eef0f3', .1);
      rk.forEach((c, i) => { r.s.kutu(-2.7, 2.7, -1.6 + i * .7, .8, 1.0, .46, c, .06); r.s.kutu(-2.27, 1.0 + (i % 2) * .8, -1.35 + i * .58, .1, .5, .42, c, .03); });
      r.s.kutu(-.35, 1.66, 1.15, .95, .08, .7, rk[0], .03, .2); r.s.kutu(-.3, 1.74, 1.15, .95, .08, .7, rk[3], .03, -.12); r.s.kutu(1.6, 1.66, 1.1, .9, .06, .66, '#ffffff', .02, .3);
      r.s.kutu(2.9, .5, 2.6, .9, 1.5, .9, '#ffffff', .12); r.s.kutu(2.9, 2.0, 2.6, .5, .5, .5, rk[2], .1, .4);
    },
    konu(r) {
      masa(r, .7, 1.1); yerlestir(r, robot({ onluk: '#ffffff' }), .7, -.5);
      const kt = ['#a81f2f', '#d3962b', '#111b32', '#2f8c8f', '#f0560f', '#5b34d6', '#cdd1d9'];
      r.s.kutu(-3.0, .5, -.3, .9, 2.4, 4.2, '#eef0f3', .08); for (let q = 0; q < 2; q++) for (let i = 0; i < 9; i++) r.s.kutu(-2.75, .75 + q * 1.08, -2.0 + i * .42, .72, .62 + ((i * 7 + q * 3) % 4) * .08, .28, kt[(i * 3 + q * 2) % 7], .03);
      const kr = new T.Group(); const y = new Yapi(); y.kure(0, 0, 0, .74, '#c8d1e5'); [[.4, .45, .42, .3], [-.3, .1, .66, .32], [.5, -.2, .5, .26], [-.55, -.35, .3, .28], [.1, .62, -.35, .3], [-.6, .3, -.3, .3], [.3, -.4, -.5, .32]].forEach((q) => y.kure(q[0], q[1], q[2], q[3], '#3a558f', [1, 1, 1])); y.halka(0, 0, 0, .95, .04, RENK.koyu, 0, 0); kr.add(y.mat()); kr.position.set(2.45, 1.95, 2.55); kr.rotation.z = .35; r.g.add(kr); r.s.sil(2.45, .5, 2.55, .12, .5, .52, RENK.koyu, 20);
      r.anim.push((t) => { kr.rotation.y = t * .5; });
      r.s.halka(-.2, 1.82, 1.25, .34, .07, RENK.koyu, Math.PI / 2 - .5); r.s.ekle(sekil('sap', () => new T.CylinderGeometry(.06, .07, .6, 10)), -.62, 1.72, 1.52, RENK.koyu, Math.PI / 2, 0, .9);
      r.s.kutu(1.7, 1.66, 1.1, .8, .1, .6, '#ffffff', .02, -.2);
    },
    senaryo(r) {
      masa(r, .7, 1.1); yerlestir(r, robot({ gozluk: false, onluk: '#d3daea' }), .7, -.5);
      r.s.kutu(.7, 1.66, 1.15, 1.35, .42, .8, RENK.murekkep, .1); r.s.kutu(.7, 1.72, 1.6, 1.2, .16, .36, '#dfe2e8', .05); r.s.ekle(kutuGeo(.9, 1.0, .05, .02, 1), .7, 2.5, .98, '#ffffff', -.2); for (let i = 0; i < 4; i++) r.n.ekle(kutuGeo(.62 - (i % 2) * .16, .06, .02, .005, 1), .66 - (i % 2) * .06, 2.76 - i * .17, 1.0 - i * -.034, i ? '#9da3b0' : RENK.yesil, -.2);
      const yp = []; for (let i = 0; i < 5; i++) { const y = new Yapi(); y.kutu(0, 0, 0, .8, .04, 1.05, '#ffffff', .01); for (let k = 0; k < 4; k++) y.kutu(-.04, .04, -.34 + k * .2, .54 - (k % 2) * .14, .012, .06, '#b4b9c4', .004); const m = y.mat(); r.g.add(m); yp.push(m); }
      r.anim.push((t, a) => yp.forEach((m, i) => { const q = (t * .12 + i / 5) % 1, k = Math.sin(q * Math.PI); m.position.set(-2.5 + Math.sin(q * 6 + i) * .5, .72 + q * 2.5, -1.4 + i * .62); m.rotation.set(.5 * Math.sin(t * .7 + i), t * .3 + i, .4 * Math.cos(t * .6 + i)); m.scale.setScalar(.55 + .45 * k); }));
      r.s.sil(2.75, .5, 2.5, .42, .34, .85, '#e2e4ea', 20); [[2.6, 1.36, 2.4], [2.95, 1.4, 2.62], [2.72, 1.5, 2.7]].forEach((q) => r.s.kure(q[0], q[1], q[2], .2, '#ffffff'));
    },
    ses(r) {
      masa(r, .7, 1.1); yerlestir(r, robot({ kulaklik: true }), .7, -.5);
      for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) r.s.ekle(sekil('kpk', () => new T.ConeGeometry(.52, .34, 4)), -3.2, 1.35 + k * .98, -2.35 + i * 1.22, (i + k) % 2 ? '#162241' : '#cdd1d9', 0, Math.PI / 4, -Math.PI / 2);
      const mk = new Yapi(); mk.sil(0, 0, 0, .3, .3, .5, RENK.koyu, 20); mk.kure(0, .5, 0, .3, '#8a91a2'); mk.kure(0, 0, 0, .3, RENK.koyu); const m = mk.mat(); m.position.set(1.75, 2.35, 1.25); m.rotation.x = -.35; r.g.add(m);
      r.s.sil(2.15, 1.66, 1.35, .3, .34, .1, RENK.koyu, 20); r.s.ekle(sekil('kl1', () => new T.CylinderGeometry(.05, .05, .95, 8)), 1.98, 2.1, 1.35, '#8a91a2', 0, 0, .42);
      r.s.kutu(-.45, 1.66, 1.1, 1.3, .22, .8, RENK.murekkep, .06); const kd = [];
      for (let i = 0; i < 5; i++) { const y = new Yapi().kutu(0, 0, 0, .12, .16, .2, i % 2 ? RENK.neon : '#ffffff', .03).isik(); y.position.set(-.92 + i * .24, 1.88, 1.1); r.g.add(y); kd.push(y); }
      r.anim.push((t, a) => kd.forEach((q, i) => { q.position.z = 1.1 + Math.sin(t * (1.2 + i * .37) + i) * .22 * (.4 + a); }));
      r.s.sil(2.85, .5, 2.75, .5, .55, 1.6, '#eef0f3', 24); r.s.halka(2.85, 1.7, 2.75, .34, .06, RENK.neon, Math.PI / 2);
    },
    gorsel(r) {
      masa(r, -.1, 1.25, 2.5); yerlestir(r, robot({ bere: true, onluk: '#ffffff' }), -.2, -.4);
      const k = new T.Group(), y = new Yapi(); y.kutu(0, 0, 0, .82, .66, 1.0, RENK.koyu, .1); y.sil(0, .33, .68, .27, .3, .5, RENK.murekkep, 20, Math.PI / 2); y.sil(0, .33, .95, .22, .22, .06, RENK.neon, 20, Math.PI / 2); y.kutu(.28, .66, -.1, .2, .2, .4, '#8a91a2', .05); k.add(y.mat()); k.position.set(2.55, 2.0, .3); k.rotation.y = -2.2; r.g.add(k);
      for (let i = 0; i < 3; i++) { const a = i * 2.09 + .4; r.s.ekle(sekil('ayk', () => new T.CylinderGeometry(.05, .05, 1.65, 8)), 2.55 + Math.sin(a) * .36, 1.28, .3 + Math.cos(a) * .36, '#8a91a2', -Math.cos(a) * .42, 0, Math.sin(a) * .42); }
      r.anim.push((t, a) => { k.rotation.y = -2.2 + Math.sin(t * .5) * .35; });
      r.s.sil(-2.85, .5, 2.75, .4, .42, .08, RENK.koyu, 20); r.s.sil(-2.85, .5, 2.75, .05, .05, 2.5, '#8a91a2', 8); r.s.kutu(-2.7, 2.6, 2.6, 1.0, 1.0, .22, RENK.koyu, .06, .6); r.n.kutu(-2.63, 2.7, 2.71, .82, .8, .06, '#fff3c4', .04, .6);
      r.kareler = []; for (let i = 0; i < 3; i++) { r.s.kutu(-3.36, 1.0, -2.15 + i * 1.45, .12, 1.85, 1.1, RENK.koyu, .05); const m = new T.MeshBasicMaterial({ color: '#dfe2e8' }); temizlenecek.push(m); const p = duzlem(.94, 1.68, m); p.rotation.y = Math.PI / 2; p.position.set(-3.28, 1.93, -2.15 + i * 1.45); r.g.add(p); r.kareler.push(p); }
    },
    kurgu(r) {
      masa(r, .5, 1.1, 4.1); yerlestir(r, robot({ onluk: '#dfe2e8' }), .5, -.5);
      r.s.kutu(-.5, 1.66, 1.1, 1.5, .12, .62, RENK.murekkep, .04); for (let i = 0; i < 6; i++) r.n.kutu(-1.05 + i * .22, 1.78, 1.0 + (i % 2) * .2, .14, .05, .14, i % 3 ? '#cdd1d9' : RENK.neon, .02);
      const kl = new T.Group(), a1 = new Yapi(); a1.kutu(0, 0, 0, 1.2, .8, .1, RENK.koyu, .04); a1.kutu(0, .16, .055, .9, .1, .02, '#ffffff', .01); a1.kutu(-.12, .36, .055, .66, .08, .02, '#8a91a2', .01); const ust = new Yapi(); for (let i = 0; i < 4; i++) ust.kutu(.15 + i * .3, 0, 0, .3, .2, .1, i % 2 ? RENK.koyu : '#ffffff', .01); const um = ust.mat(); um.position.set(-.6, .82, 0); kl.add(a1.mat(), um); kl.position.set(1.95, 1.66, 1.15); kl.rotation.y = .5; r.g.add(kl);
      r.anim.push((t, a) => { const q = (t * .55) % 3; um.rotation.z = q < .5 ? .55 * Math.sin(q / .5 * Math.PI) : 0; });
      r.s.kutu(-3.0, .5, -1.2, .8, 1.0, 2.2, '#eef0f3', .08); for (let i = 0; i < 5; i++) r.s.sil(-3.0, 1.5, -2.0 + i * .42, .3, .3, .1, i % 2 ? RENK.murekkep : '#cdd1d9', 20, 0, 0);
      r.s.kutu(-2.95, .5, 2.3, 1.1, .7, 1.1, RENK.murekkep, .2); r.s.kutu(-2.95, 1.2, 2.3, .9, .3, .9, '#dfe2e8', .14);
    },
    kapak(r) {
      masa(r, .9, 1.25, 3.0); yerlestir(r, robot({ bere: false, kasket: '#5b34d6', onluk: '#ffffff' }), .9, -.35);
      r.kareler = []; for (let i = 0; i < 4; i++) { const zz = -2.45 + i * 1.32; r.s.kutu(-3.36, .92, zz, .12, 2.0, 1.16, '#ffffff', .05); const m = new T.MeshBasicMaterial({ color: '#dfe2e8' }); temizlenecek.push(m); const p = duzlem(1.02, 1.82, m); p.rotation.y = Math.PI / 2; p.position.set(-3.28, 1.92, zz); r.g.add(p); r.kareler.push(p); }
      ['#a81f2f', '#d3962b', '#2f8c8f', '#5b34d6', '#4c66a2'].forEach((c, i) => r.s.sil(-.1 + i * .34, 1.66, 1.5, .12, .12, .22, c, 14));
      r.s.kutu(1.7, 1.66, 1.1, .56, .04, .98, '#ffffff', .01, .25); r.s.kutu(1.7, 1.69, .95, .42, .03, .5, '#5b34d6', .01, .25);
      const f = new T.Group(), y = new Yapi(); y.sil(0, 0, 0, .05, .06, .8, '#d3962b', 8); y.sil(0, .8, 0, .09, .05, .16, '#8a91a2', 10); y.sil(0, .94, 0, .03, .09, .2, '#4c66a2', 10); f.add(y.mat()); f.position.set(2.0, 1.75, 1.05); f.rotation.z = -.5; r.g.add(f); r.anim.push((t, a) => { f.rotation.z = -.5 + Math.sin(t * 2.2) * .22 * (.3 + a); f.position.x = 2.0 + Math.sin(t * 2.2) * .1; });
    },
    denetci(r) {
      masa(r, .9, 1.1, 3.2); yerlestir(r, robot({ gozluk: true, onluk: '#ffffff' }), .9, -.5);
      const b = new T.Group(), y = new Yapi(); y.halka(0, 0, 0, .62, .1, RENK.koyu, 0); y.sil(0, -1.12, 0, .09, .11, .95, RENK.koyu, 12); b.add(y.mat()); const cm = new T.Mesh(sekil('mcm', () => new T.CircleGeometry(.58, 28)), mat.cam); b.add(cm); b.position.set(-2.35, 2.6, .5); b.rotation.set(-.3, .6, .35); r.g.add(b); r.anim.push((t, a) => { b.position.y = 2.6 + Math.sin(t * 1.3) * .14; b.rotation.z = .35 + Math.sin(t * .9) * .14; });
      r.s.kutu(-2.35, .5, .5, 1.3, .8, 1.3, '#eef0f3', .14);
      ['#f0560f', '#ff5a36'].forEach((c, i) => { r.s.sil(.2 + i * .62, 1.66, 1.15, .2, .24, .24, c, 18); r.s.sil(.2 + i * .62, 1.9, 1.15, .07, .07, .22, '#8a91a2', 10); r.s.kure(.2 + i * .62, 2.2, 1.15, .14, RENK.koyu); });
      r.s.kutu(1.95, 1.66, 1.1, .7, .06, .9, '#ffffff', .01, -.15); for (let i = 0; i < 3; i++) r.n.kutu(1.75 + i * .03, 1.73, .85 + i * .24, .12, .02, .12, i === 1 ? RENK.turuncu : RENK.neon, .01, -.15);
    },
    onay(r) {
      r.s.sil(1.0, .5, 1.6, 1.25, 1.4, .5, '#ffffff', 36); r.s.sil(1.0, 1.0, 1.6, .95, .95, .14, RENK.murekkep, 36);
      const d = new T.Mesh(sekil('dgm', () => new T.CylinderGeometry(.74, .8, .42, 36)), new T.MeshLambertMaterial({ color: RENK.neon, emissive: '#d8401a', emissiveIntensity: .55 })); temizlenecek.push(d.material); d.position.set(1.0, 1.3, 1.6); r.g.add(d); r.dugme = d;
      const cm = new T.Mesh(sekil('kbe', () => new T.SphereGeometry(1.12, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)), mat.cam); cm.position.set(1.0, 1.1, 1.6); r.g.add(cm); r.kubbe = cm;
      r.s.kutu(-2.2, .5, -.6, 1.5, .55, 1.3, RENK.murekkep, .2); r.s.kutu(-2.75, .9, -.6, .4, 1.0, 1.3, RENK.murekkep, .16); r.s.kutu(-2.2, .5, 1.3, 1.5, .55, 1.3, RENK.murekkep, .2); r.s.kutu(-2.75, .9, 1.3, .4, 1.0, 1.3, RENK.murekkep, .16);
      r.anim.push((t, a) => { const k = .5 + .5 * Math.sin(t * 2.4); d.material.color.set(r.bekliyor ? RENK.neon : RENK.iyi); d.material.emissive.set(r.bekliyor ? '#f0560f' : '#3a558f'); d.material.emissiveIntensity = .3 + k * .45; });
    },
    yayin(r) {
      masa(r, .3, 1.2, 2.9); yerlestir(r, robot({ kasket: '#f0560f' }), .3, -.45);
      const ck = new T.Group(), y = new Yapi(); y.ekle(sekil('cnk', () => { const g = new T.SphereGeometry(1.15, 28, 10, 0, Math.PI * 2, 0, .95); g.rotateX(Math.PI); return g; }), 0, 1.15, 0, '#ffffff'); y.sil(0, .1, 0, .04, .04, 1.05, '#8a91a2', 8); y.kure(0, 1.15, 0, .14, RENK.neon); const cmesh = y.mat(); cmesh.material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); temizlenecek.push(cmesh.material); ck.add(cmesh); ck.position.set(2.5, 2.15, 2.3); ck.rotation.set(.75, .5, 0); r.g.add(ck); r.s.sil(2.5, .5, 2.3, .16, .4, 1.7, RENK.murekkep, 18);
      r.anim.push((t) => { ck.rotation.set(.7, .5 + Math.sin(t * .45) * .5, 0, 'YXZ'); });
      r.dalga = [0, 1, 2].map((i) => { const m = new T.Mesh(sekil('dlg', () => new T.TorusGeometry(.6, .045, 8, 32)), new T.MeshBasicMaterial({ color: RENK.neon, transparent: true })); temizlenecek.push(m.material); r.g.add(m); return m; });
      r.anim.push((t, a) => r.dalga.forEach((m, i) => { const q = (t * .5 + i / 3) % 1; m.visible = true; m.position.set(2.5 + .7 * q, 3.4 + q * 1.9, 2.3 + .9 * q); m.rotation.set(-.95, .5, 0); m.scale.setScalar(.35 + q * 1.1); m.material.opacity = (1 - q) * (.25 + .6 * a); }));
      r.s.kutu(-2.95, .5, -.4, .9, 2.1, 3.0, '#eef0f3', .1); for (let i = 0; i < 6; i++) r.n.kutu(-2.49, .9 + (i % 3) * .55, -1.4 + Math.floor(i / 3) * 1.35, .04, .28, .9, i % 2 ? '#c8d1e5' : RENK.neon, .02);
    },
    analist(r) {
      masa(r, .9, 1.25, 2.9); yerlestir(r, robot({ gozluk: true }), .9, -.4);
      const ck = []; const rk = ['#a81f2f', '#d3962b', '#2f8c8f', '#5b34d6', RENK.neon]; r.s.kutu(-2.6, .5, .2, 1.5, .3, 5.0, '#eef0f3', .1);
      rk.forEach((c, i) => { const m = new Yapi().kutu(0, 0, 0, .86, 1, .7, c, .06).mat(); m.position.set(-2.6, .8, -1.65 + i * .92); r.g.add(m); ck.push(m); }); const hd = [1.1, 1.9, .8, .55, 2.3];
      r.anim.push((t, a) => ck.forEach((m, i) => { m.scale.y = hd[i] * (.86 + .14 * Math.sin(t * 1.1 + i * 1.7)); }));
      r.s.kutu(.4, 1.66, 1.25, 1.1, .08, .7, RENK.murekkep, .03, .1); r.s.kutu(2.0, 1.66, 1.2, .55, .5, .55, '#ffffff', .08, .4);
    },
    muhasebe(r) {
      masa(r, .8, 1.25, 2.4); yerlestir(r, robot({ govde: '#1e2b49', onluk: '#dfe2e8' }), .8, -.4);
      const kv = (x, z, c, n) => { const k = new T.Mesh(sekil('kvn', () => new T.CylinderGeometry(.72, .72, 2.1, 28, 1, true)), mat.cam); k.position.set(x, 1.85, z); r.g.add(k); r.s.sil(x, .5, z, .8, .86, .3, '#ffffff', 28); r.s.halka(x, 2.92, z, .74, .06, '#ffffff'); for (let i = 0; i < n; i++) { const a = i * 2.4, q = .36 * ((i * 7) % 5) / 4; r.s.sil(x + Math.sin(a) * q, .8 + i * .085, z + Math.cos(a) * q, .3, .3, .08, c, 18); } };
      kv(-2.35, -1.2, '#ffc247', 10); kv(-2.35, .95, RENK.neon, 17);
      r.s.kutu(.5, 1.66, 1.2, 1.0, .1, .72, '#a81f2f', .02, -.15); r.s.kutu(.5, 1.76, 1.2, .94, .05, .66, '#ffffff', .01, -.15); r.s.kutu(1.65, 1.66, 1.2, .5, .1, .72, RENK.koyu, .03, .2); for (let i = 0; i < 6; i++) r.n.kutu(1.52 + (i % 2) * .22, 1.77, 1.02 + Math.floor(i / 2) * .18, .13, .02, .1, i ? '#cdd1d9' : RENK.neon, .01);
      const pr = new Yapi().sil(0, 0, 0, .28, .28, .08, '#ffc247', 20).mat(); r.g.add(pr); r.anim.push((t) => { const q = (t * .4) % 1; pr.position.set(-2.35, 3.9 - q * 2.0, -1.2); pr.rotation.x = t * 3; pr.visible = q < .9; });
    },
    teknik(r) {
      r.s.kutu(-1.35, .5, -1.0, .9, 1.7, 1.2, '#eef0f3', .1); for (let i = 0; i < 4; i++) r.n.kutu(-.88, .75 + i * .36, -1.0, .04, .16, .8, i % 2 ? '#ffc247' : RENK.neon, .02);
      yerlestir(r, robot({ kasket: '#ffc247', govde: '#162241' }), .7, .1, .5);
      r.s.kutu(-1.0, .5, 1.3, 1.2, .55, .7, RENK.turuncu, .08); r.s.halka(-1.0, 1.05, 1.3, .2, .05, RENK.koyu, 0);
      r.s.halka(1.4, .62, 1.6, .5, .1, RENK.koyu); r.s.halka(1.4, .8, 1.6, .5, .1, RENK.murekkep);
    },
    musteri(r) {   // karşılama masası: gelen istek kâğıtları tepside, telefon ve küçük bir çiçek
      r.s = new Yapi(); r.s.plaka(0, 0, 0, r.w, r.d, .5, RENK.beyaz, .9, .1);
      masa(r, .2, 1.0, 3.3); yerlestir(r, robot({ kulaklik: true, onluk: '#ffffff' }), .2, -.6);
      r.s.kutu(-.75, 1.66, 1.05, 1.0, .1, .8, RENK.murekkep, .04); for (let i = 0; i < 3; i++) r.s.kutu(-.75 + (i % 2) * .06, 1.76 + i * .07, 1.05, .82, .05, .62, i === 2 ? RENK.turuncu : '#ffffff', .02, (i - 1) * .08);
      r.s.kutu(1.15, 1.66, 1.1, .5, .07, .9, RENK.koyu, .06, -.2); r.n.kutu(1.15, 1.735, 1.1, .4, .02, .74, RENK.neon, .02, -.2);
      r.s.sil(-2.2, .5, 2.1, .36, .28, .7, '#eef0f3', 20); [[-2.2, 1.55, 2.1], [-2.42, 1.4, 2.25], [-1.98, 1.42, 2.0]].forEach((q) => r.s.kure(q[0], q[1], q[2], .3, '#7fa08a'));
    },
    plan(r) { r.s = new Yapi(); r.s.kutu(.3, .1, .9, 2.8, 1.0, 1.0, '#dbdee5', .1); yerlestir(r, robot({ hayalet: true }), .3, -.6, 0, .1); }
  };

  /* ---------- Yerleşim: geniş ekran (yılan bant) ve telefon (merdiven bant) ---------- */
  function yerlesim() {
    const B = 5.75;
    if (!dar) {
      const c = (i) => i * 10.3, r = (j) => j * 13.5;
      return {
        oda: { marka: [c(0), r(0)], konu: [c(1), r(0)], senaryo: [c(2), r(0)], ses: [c(3) + 1.5, r(0)], gorsel: [c(4) + 1.5, r(0)], kurgu: [c(4) + 1.5, r(1)], kapak: [c(3) + 1.5, r(1)], denetci: [c(2), r(1)], onay: [c(.62), r(1)], yayin: [c(0), r(2)], analist: [c(3) + 1.5, r(2)], muhasebe: [c(4) + 1.5, r(2)] },
        vitrin: [c(1.5), r(2) + .4], teknik: [-6.6, -11.4], plan: { reklam: [-3.6, r(2) + 14.6], topluluk: [6.0, r(2) + 14.6], musteri: [15.6, r(2) + 14.6] },
        mudur: [19.4, -14.2], mudurY: 6.6, tugay: [32.6, -15.2], tugayY: 7.6,
        dolap: MARKALAR.map((_, i, l) => [-14.6, 24.8 - (l.length - 1 - i) * 5.3]),
        kose: [[-5.6, B], [c(4) + 9.6, B], [c(4) + 9.6, r(1) + B], [-7.4, r(1) + B], [-7.4, r(2) + B], [c(1.5) + 1.2, r(2) + B]],
        kapi: { kapi1: [c(2.5) + .85, B], kapi2: [c(4) + 9.6, r(.62)], kapi3: [c(2), r(1) + B] }, izGiris: -11.7, kart: 1.18
      };
    }
    const L = 12.6, P = [], kose = [[-3.4, 0]]; let x = 0, z = 0;
    for (let i = 0; i < 5; i++) { P.push([x + L / 2, z - B]); x += L; kose.push([x, z]); P.push([x - B, z + L / 2]); z += L; kose.push([x, z]); }
    kose.push([x + L * .62, z]);
    const a = ['marka', 'konu', 'senaryo', 'ses', 'gorsel', 'kurgu', 'kapak', 'denetci', 'onay', 'yayin'], od = {}; a.forEach((q, i) => { od[q] = P[i]; });
    od.analist = xz(.4, 62.6); od.muhasebe = xz(8.5, 67.3);
    const [px, pz] = xz(4.1, -10.6);
    return {
      oda: od, vitrin: [x + L / 2 + .4, z - B + .2], teknik: xz(11.0, -6.0), plan: { reklam: xz(.4, 72.4), topluluk: xz(8.5, 77.1), musteri: xz(.4, 81.8) },
      mudur: xz(1.9, -23.6), mudurY: 3.6, tugay: xz(10.7, -29.4), tugayY: 3.8,
      dolap: MARKALAR.map((_, i, l) => [px, pz + (i - (l.length - 1) / 2) * 5.0]),
      kose, kapi: { kapi1: [2 * L, L + 1.75], kapi2: [3 * L, 2 * L + 1.75], kapi3: [4 * L, 3 * L + 1.75] }, izGiris: null, kart: 1.08
    };
  }

  /* ---------- Marka dolabı ---------- */
  const DOLAP = { w: 4.5, h: 8.2, d: 3.0 };
  function dolap(m, x, z) {
    const g = new T.Group(); g.position.set(x, 0, z); const s = new Yapi();
    s.plaka(0, 0, 0, DOLAP.d + 1.1, DOLAP.w + .75, .4, RENK.beyaz, .6, .08);
    s.kutu(0, .4, 0, DOLAP.d, DOLAP.h, DOLAP.w, m.bos ? '#f1f2f5' : RENK.murekkep, .16, 0, 2);
    s.kutu(0, DOLAP.h + .4, 0, DOLAP.d - .2, .22, DOLAP.w - .2, m.renk, .1);
    if (!m.bos) for (let i = 0; i < 3; i++) s.sil(-.7 + i * .7, DOLAP.h + .62, 0, .22, .22, .12, RENK.koyu, 18);
    g.add(s.mat());
    const c = tuvalYap(480, 872), t = doku(c), mt = new T.MeshBasicMaterial({ map: t, transparent: true }); temizlenecek.push(mt);
    const p = duzlem(DOLAP.w - .2, DOLAP.h - .2, mt); p.rotation.y = Math.PI / 2; p.position.set(DOLAP.d / 2 + .012, DOLAP.h / 2 + .4, 0); g.add(p);
    dunya.add(g); const r = { id: 'd-' + m.id, m, g, x, z, y: 0, c, t, w: DOLAP.d + 1.1, d: DOLAP.w + .75, yuk: 0, hedefYuk: 0 }; dolaplar[m.id] = r; dolapCiz(r); return r;
  }
  function dolapCiz(r) {
    const g = r.c.getContext('2d'), W = 480, H = 872, m = r.m, bosM = m.bos; g.clearRect(0, 0, W, H);
    g.fillStyle = bosM ? '#ffffff' : RENK.koyu; yk(g, 6, 6, W - 12, H - 12, 22); g.fill();
    g.fillStyle = m.renk; yk(g, 24, 24, W - 48, 74, 16); g.fill(); g.fillStyle = '#fff'; g.font = F(38, 650); g.textBaseline = 'middle'; g.fillText(sigan(g, m.ad, W - 90), 44, 63);
    const n = KAYNAKLAR.length, sut = 2, sat = Math.ceil(n / sut), bw = (W - 48 - 14) / 2, bh = (H - 98 - 24 - 14) / sat - 9;
    KAYNAKLAR.forEach((k, i) => {
      const h = k.h[m.id], X = 24 + (i % sut) * (bw + 14), Y = 112 + Math.floor(i / sut) * (bh + 9), ilgili = secili && k.kim.includes(secili), sonuk = secili && EKIP.some((q) => q.id === secili) && !ilgili && !['mudur', 'tugay', 'teknik', 'vitrin'].includes(secili);
      g.globalAlpha = sonuk ? .28 : 1; const acik = h.d === 'bagli' || h.d === 'elle';
      yk(g, X, Y, bw, bh, 10);
      if (acik) { g.fillStyle = ilgili ? RENK.neon : bosM ? '#e8eaef' : '#19284c95'; g.fill(); } else { g.setLineDash([9, 8]); g.lineWidth = 2.5; g.strokeStyle = ilgili ? RENK.turuncu : bosM ? '#b9bec8' : '#3f4a63'; g.stroke(); g.setLineDash([]); }
      g.fillStyle = h.d === 'bagli' ? (ilgili ? RENK.koyu : RENK.iyi) : h.d === 'elle' ? '#ffc247' : bosM ? '#c5c9d2' : '#4c576f'; g.beginPath(); g.arc(X + 22, Y + bh / 2, 7, 0, 7); g.fill();
      g.fillStyle = ilgili && acik ? RENK.koyu : acik ? '#f0f2f8' : bosM ? '#7d8390' : '#7f889c'; g.font = F(19, 540); g.fillText(sigan(g, k.ad, bw - 50), X + 40, Y + bh / 2 + 1);
      g.globalAlpha = 1;
    });
    r.t.needsUpdate = true;
  }

  /* ---------- Duvar ekranları ---------- */
  const nokta = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  function ornekMarka() { return rehberDurum ? rehberDurum.marka : (markaSec && ORNEK[markaSec] ? markaSec : 'mt'); }
  const EKRAN = {
    marka(g, W, H, t) { const l = markaSec && markaSec !== 'ye' ? [MARKALAR.find((m) => m.id === markaSec)] : MARKALAR.filter((x) => !x.bos), i = l.length > 1 ? Math.floor(t / 2.6) % l.length : 0, m = l[i]; g.fillStyle = m.renk; yk(g, 20, 20, 120, 160, 14); g.fill(); g.fillStyle = '#fff'; g.font = F(64, 700); g.textAlign = 'center'; g.fillText(m.ad[0], 80, 104); g.textAlign = 'left'; g.font = F(27, 650); g.fillText(m.ad, 162, 44); ['Kurallar', 'Görünüm', 'Sesler', 'Saatler'].forEach((s, k) => { const a = (t * 1.6 % 10.4 / 1.3) > k; nokta(g, 172, 84 + k * 29, 7, a ? RENK.neon : '#2c3750'); g.fillStyle = a ? '#e4e8f2' : '#6b758c'; g.font = F(20); g.fillText(s, 190, 85 + k * 29); }); },
    konu(g, W, H, t) { const o = ORNEK[ornekMarka()]; g.fillStyle = '#9faac4'; g.font = F(18); g.fillText('Sıradaki konu', 24, 34); g.fillStyle = '#fff'; g.font = F(29, 650); satirla(g, o.ad, 250).slice(0, 3).forEach((s, i) => g.fillText(s, 24, 72 + i * 35)); g.save(); g.translate(330, 96); g.strokeStyle = RENK.neon; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.stroke(); for (let i = 0; i < 5; i++) { const a = (t * .35 + i / 5) % 1 * Math.PI; g.globalAlpha = .75; g.beginPath(); g.ellipse(0, 0, Math.abs(56 * Math.cos(a)), 56, 0, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(-56, 0); g.lineTo(56, 0); g.moveTo(-48, -28); g.lineTo(48, -28); g.moveTo(-48, 28); g.lineTo(48, 28); g.stroke(); g.restore(); g.fillStyle = RENK.neon; g.font = F(18, 600); g.fillText('2 kaynak doğruladı', 24, 180); },
    senaryo(g, W, H, t) { const o = ORNEK[ornekMarka()], n = Math.floor((t * 14) % (o.satir.join(' ').length + 34)); let k = 0, y = 32; g.font = F(22, 580); o.satir.forEach((s, i) => { satirla(g, s, W - 48).forEach((p) => { const q = p.slice(0, Math.max(0, n - k)); g.fillStyle = i ? '#d0d8e9' : RENK.neon; g.fillText(q, 24, y); if (n >= k && n <= k + p.length && Math.floor(t * 3) % 2) g.fillRect(27 + g.measureText(q).width, y - 12, 3, 24); k += p.length + 1; y += 29; }); y += 5; }); },
    ses(g, W, H, t) { const n = 44, ph = (t * .22) % 1; for (let i = 0; i < n; i++) { const a = Math.abs(Math.sin(i * 1.7) * Math.cos(i * .53 + 1)) * 60 + 6 + Math.sin(t * 5 + i) * 4; g.fillStyle = i / n < ph ? RENK.neon : '#2c3750'; yk(g, 24 + i * 8.4, 78 - a / 2, 5, a, 2.5); g.fill(); } g.fillStyle = '#fff'; g.fillRect(24 + ph * n * 8.4, 26, 2.5, 104); const k = ORNEK[ornekMarka()].satir[0].split(' '); g.font = F(23, 600); let x = 24; k.forEach((s, i) => { const a = Math.floor(ph * k.length) === i; g.fillStyle = a ? RENK.neon : '#d0d8e9'; if (x + g.measureText(s).width < W - 16) g.fillText(s, x, 164); x += g.measureText(s + ' ').width; }); },
    gorsel(g, W, H, t) { const im = imgeler[ornekMarka()], a = Math.floor(t / 1.1) % 6; for (let i = 0; i < 6; i++) { const X = 20 + (i % 3) * 84, Y = 16 + Math.floor(i / 3) * 88; g.save(); yk(g, X, Y, 76, 80, 8); g.clip(); if (im) g.drawImage(im, 20 + (i % 3) * 60, 30 + Math.floor(i / 3) * 170, 110, 116, X, Y, 76, 80); g.restore(); if (i === a) { g.strokeStyle = RENK.neon; g.lineWidth = 4; yk(g, X, Y, 76, 80, 8); g.stroke(); } } g.fillStyle = '#fff'; g.font = F(23, 650); g.fillText('Kare ' + (a + 1), 288, 44); g.font = F(17); g.fillStyle = '#9faac4'; ['Önce kare', 'sonra denetim', 'sonra kredi'].forEach((s, i) => g.fillText(s, 288, 84 + i * 28)); },
    kurgu(g, W, H, t) { const ph = (t * .13) % 1, rk = [RENK.neon, '#7fa2ff', '#ffffff', '#ffc247']; for (let k = 0; k < 4; k++) { let x = 20; for (let i = 0; i < 7; i++) { const w = 26 + ((i * 37 + k * 23) % 46); if (x + w > W - 20) break; g.globalAlpha = (i + k) % 4 === 3 ? .22 : .9; g.fillStyle = rk[k]; yk(g, x, 22 + k * 32, w, 24, 6); g.fill(); x += w + 6; } } g.globalAlpha = 1; g.fillStyle = RENK.turuncu; g.fillRect(20 + ph * (W - 40), 12, 3, 142); g.fillStyle = '#d0d8e9'; g.font = F(19, 600); g.fillText((ph * 26.9).toFixed(1).replace('.', ',') + ' sn', 20, 178); g.fillStyle = '#6b758c'; g.textAlign = 'right'; g.fillText('ses, görüntü, yazı, efekt', W - 20, 178); g.textAlign = 'left'; },
    kapak(g, W, H, t) { ['mt', 'gu', 'hi', 'mh'].forEach((m, i) => { const im = imgeler[m], X = 18 + i * 97, a = Math.floor(t / 1.6) % 4 === i; if (im) { g.save(); yk(g, X, a ? 12 : 20, 88, 156, 9); g.clip(); g.drawImage(im, X, a ? 12 : 20, 88, 156); g.restore(); } if (a) { g.strokeStyle = RENK.neon; g.lineWidth = 4; yk(g, X, 12, 88, 156, 9); g.stroke(); } }); },
    denetci(g, W, H, t) { const l = ['Tarih ve sayılar', 'Süre tutuyor', 'Yazı söze denk', 'Ses seviyesi'], n = (t * .8) % 6; l.forEach((s, i) => { const d = i === 2 && n < 4.2; nokta(g, 34, 34 + i * 38, 10, n > i ? (d ? RENK.turuncu : RENK.iyi) : '#2c3750'); g.fillStyle = n > i ? '#fff' : '#6b758c'; g.font = F(23, 560); g.fillText(s, 58, 35 + i * 38); }); g.font = F(26, 700); g.textAlign = 'right'; g.fillStyle = n > 4.6 ? RENK.iyi : n > 2 ? '#ff6b57' : '#6b758c'; g.fillText(n > 4.6 ? 'Geçti' : n > 2 ? 'Düzelt' : 'Bakıyor', W - 22, 100); g.textAlign = 'left'; },
    onay(g, W, H, t) { const im = imgeler[ornekMarka()]; if (im) { g.save(); yk(g, 20, 14, 98, 172, 10); g.clip(); g.drawImage(im, 20, 14, 98, 172); g.restore(); } const n = canli.onay || 0; g.fillStyle = n ? RENK.neon : RENK.iyi; g.font = F(19, 600); g.fillText(n ? 'Tugay’ı bekliyor' : 'Bekleyen yok', 142, 40);
      if (n) { g.fillStyle = '#fff'; g.font = F(76, 700); g.fillText(String(n), 140, 100); g.font = F(24, 560); g.fillStyle = '#d0d8e9'; g.fillText('video', 146 + g.measureText('0').width * 3.2 * String(n).length, 112); }
      else { g.strokeStyle = RENK.neon; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(148, 102); g.lineTo(170, 124); g.lineTo(216, 76); g.stroke(); }
      g.fillStyle = '#9faac4'; g.font = F(18); g.fillText(n ? 'İzle, “olur” de, çıksın' : 'Yeni video gelince yanar', 142, 166); },
    yayin(g, W, H, t) { g.font = F(18, 600); g.fillStyle = '#d0d8e9'; g.fillText('Takvim', 20, 26); for (let i = 0; i < 21; i++) { const X = 20 + (i % 7) * 55, Y = 46 + Math.floor(i / 7) * 49; g.fillStyle = '#172545'; yk(g, X, Y, 47, 41, 7); g.fill(); const n = i < 6 ? 5 : i < 9 ? 2 : 0; for (let k = 0; k < n; k++) nokta(g, X + 7.5 + k * 8, Y + 28, 3.2, ['#ff6b7c', '#ffc247', '#6fe0df', '#b39bff', '#ff9a4d'][k]); if (i === Math.floor(t / 1.4) % 9) { g.strokeStyle = RENK.neon; g.lineWidth = 3; yk(g, X, Y, 47, 41, 7); g.stroke(); } } },
    analist(g, W, H, t) { const l = canli.izlenme; if (l && l.length) { const eb = Math.max(...l.map((x) => x.n)), a = Math.min(1, ((t * .5) % 5) + .15); const dz = l.slice(0, 5), ar = 152 / dz.length; dz.forEach((x, i) => { const y = 18 + i * ar; g.fillStyle = '#d0d8e9'; g.font = F(18, 560); g.fillText(x.ad, 20, y); g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = F(20, 700); g.fillText(x.n.toLocaleString('tr-TR'), W - 20, y); g.textAlign = 'left'; g.fillStyle = '#172545'; yk(g, 20, y + 12, W - 40, 9, 4.5); g.fill(); g.fillStyle = x.renk; yk(g, 20, y + 12, Math.max(9, (W - 40) * x.n / eb * a), 9, 4.5); g.fill(); }); g.fillStyle = '#6b758c'; g.font = F(16); g.fillText('Toplam izlenme', 20, 180); return; }
      const d = [171, 1248, 1282, 1162, 1218, 1285]; g.strokeStyle = '#1e315b'; g.lineWidth = 2; [40, 85, 130].forEach((y) => { g.beginPath(); g.moveTo(20, y); g.lineTo(W - 20, y); g.stroke(); }); g.strokeStyle = RENK.neon; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); const n = Math.min(1, (t * .3) % 1.6) * 5; d.forEach((v, i) => { if (i > n + .001) return; const X = 30 + i * 70, Y = 140 - v / 1400 * 110; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); d.forEach((v, i) => { if (i <= n) nokta(g, 30 + i * 70, 140 - v / 1400 * 110, 6, '#fff'); }); g.fillStyle = '#9faac4'; g.font = F(18); g.fillText('Masalsı Harita, son videolar', 20, 178); },
    muhasebe(g, W, H, t) { const k = canli.kredi, b = (y, ad, v, or, c) => { g.fillStyle = '#d0d8e9'; g.font = F(20, 560); g.fillText(ad, 20, y); g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = F(26, 700); g.fillText(v, W - 20, y); g.textAlign = 'left'; g.fillStyle = '#172545'; yk(g, 20, y + 20, W - 40, 20, 10); g.fill(); g.fillStyle = c; yk(g, 20, y + 20, Math.max(20, (W - 40) * or), 20, 10); g.fill(); }; b(34, 'Görüntü kredisi', String(k.goruntu), Math.min(1, k.goruntu / 1000), '#ffc247'); b(112, 'Ses kredisi', k.ses.toLocaleString('tr-TR'), k.ses / k.sesToplam, RENK.iyi); g.fillStyle = '#6b758c'; g.font = F(16); g.fillText('Ayrı ayrı yazılır, toplanmaz', 20, 182); }
  };
  function ekranCiz(r) { const k = r.ekran; if (!k || !EKRAN[r.id]) return; const g = k.g, W = k.c.width, H = k.c.height; g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'middle'; g.setLineDash([]); g.fillStyle = RENK.koyu; g.fillRect(0, 0, W, H); EKRAN[r.id](g, W, H, saat + r.x); k.t.needsUpdate = true; }

  /* ---------- Banttaki kart: her istasyonda biraz daha tamamlanır ---------- */
  const ASAMA = ['dosya', 'fikir', 'metin', 'metin2', 'ses', 'kare', 'kare2', 'video', 'kapak', 'kapak2', 'bekle', 'gun', 'yayin'];
  let kartDoku = {};
  function kartMat(m, a) {
    const k = m + a; if (kartDoku[k]) return kartDoku[k];
    const W = 180, H = 320, c = tuvalYap(W, H), g = c.getContext('2d'), mk = MARKALAR.find((q) => q.id === m), o = ORNEK[m] || ORNEK.mt, im = imgeler[m], i = ASAMA.indexOf(a); g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    const onay = (renk) => { nokta(g, W - 34, 34, 24, renk || RENK.neon); g.strokeStyle = renk ? '#fff' : RENK.koyu; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(W - 45, 34); g.lineTo(W - 37, 43); g.lineTo(W - 23, 26); g.stroke(); };
    const satirlar = (y) => { g.font = F(17, 560); g.fillStyle = RENK.koyu; let q = y; o.satir.forEach((s) => { satirla(g, s, W - 36).forEach((p) => { g.fillText(p, 18, q); q += 23; }); q += 8; }); };
    if (i === 0) { g.fillStyle = mk.renk; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 0, W, 60); g.fillStyle = '#fff'; g.font = F(96, 750); g.textAlign = 'center'; g.fillText(mk.ad[0], W / 2, 170); g.font = F(19, 600); g.fillText(mk.ad, W / 2, 268); }
    else if (i === 1) { nokta(g, W / 2, 84, 40, RENK.neon); g.fillStyle = RENK.koyu; yk(g, W / 2 - 15, 128, 30, 9, 4); g.fill(); yk(g, W / 2 - 10, 142, 20, 8, 4); g.fill(); g.font = F(22, 680); g.textAlign = 'center'; satirla(g, o.ad, W - 28).slice(0, 4).forEach((s, k) => g.fillText(s, W / 2, 192 + k * 28)); }
    else if (i < 4) { g.fillStyle = mk.renk; g.fillRect(0, 0, W, 12); satirlar(72); if (i === 3) onay(); }
    else if (i === 4) { g.fillStyle = mk.renk; g.fillRect(0, 0, W, 12); for (let k = 0; k < 16; k++) { const h = Math.abs(Math.sin(k * 1.9) * Math.cos(k * .7)) * 90 + 12; g.fillStyle = k < 9 ? RENK.yesil : '#c5cad6'; yk(g, 18 + k * 9.2, 110 - h / 2, 6, h, 3); g.fill(); } satirlar(200); }
    else if (im) {
      g.drawImage(im, 0, 0, W, H);
      if (i < 7) { g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); for (let k = 1; k < 3; k++) { g.moveTo(W * k / 3, 0); g.lineTo(W * k / 3, H); g.moveTo(0, H * k / 3); g.lineTo(W, H * k / 3); } g.stroke(); if (i === 6) onay(); }
      if (i === 7) { nokta(g, W / 2, H / 2, 34, 'rgba(255,255,255,.94)'); g.fillStyle = RENK.koyu; g.beginPath(); g.moveTo(W / 2 - 10, H / 2 - 16); g.lineTo(W / 2 + 17, H / 2); g.lineTo(W / 2 - 10, H / 2 + 16); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(16, H - 24, W - 32, 7); g.fillStyle = RENK.neon; g.fillRect(16, H - 24, (W - 32) * .62, 7); }
      if (i === 9 || i === 12) onay(); if (i === 10) { nokta(g, W - 34, 34, 24, RENK.turuncu); g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(W - 34, 20); g.lineTo(W - 34, 35); g.lineTo(W - 24, 40); g.stroke(); }
      if (i === 11) { g.fillStyle = RENK.neon; yk(g, 18, H - 62, W - 36, 42, 21); g.fill(); g.fillStyle = RENK.koyu; g.font = F(20, 680); g.textAlign = 'center'; g.fillText(m === 'gu' ? '29 Ara 11.00' : m === 'mt' ? '1 Oca 20.00' : 'İlk boş gün', W / 2, H - 40); }
    }
    g.textAlign = 'left'; const mt = new T.MeshBasicMaterial({ map: doku(c) }); temizlenecek.push(mt); return (kartDoku[k] = mt);
  }
  function kartYap() {
    const g = new T.Group(), s = new Yapi(); s.kutu(0, .22, 0, 1.62, 2.86, .16, '#ffffff', .07); const govde = s.mat(); govde.castShadow = false; g.add(govde);
    const yuz = duzlem(1.44, 2.56, kartMat('mt', 'dosya')); yuz.position.set(0, 1.65, .088); g.add(yuz);
    const tb = new T.Mesh(kutuGeo(1.5, .24, 1.1, .1, 1), new T.MeshLambertMaterial({ color: '#fff' })); temizlenecek.push(tb.material); tb.position.y = .14; g.add(tb);
    g.visible = false; dunya.add(g); return { g, yuz, tb, m: 'mt', a: '', y: .94 };
  }
  function kartGiydir(k, m, a) { if (k.m === m && k.a === a) return; k.m = m; k.a = a; k.yuz.material = kartMat(m, a); k.tb.material.color.set(MARKALAR.find((q) => q.id === m).renk); }

  /* ---------- Denetçi kapısı, engel, telefonlar ---------- */
  function kemer(id, x, z, yonZ) {
    const g = new T.Group(); g.position.set(x, 0, z); if (!yonZ) g.rotation.y = Math.PI / 2;
    const s = new Yapi(); s.kutu(-1.75, 0, 0, .5, 4.7, .8, RENK.beyaz, .16); s.kutu(1.75, 0, 0, .5, 4.7, .8, RENK.beyaz, .16); s.kutu(0, 4.4, 0, 4.0, .62, .8, RENK.murekkep, .2); g.add(s.mat());
    const l = new Yapi(); l.kutu(-1.47, .9, 0, .06, 3.3, .3, '#fff', .02); l.kutu(1.47, .9, 0, .06, 3.3, .3, '#fff', .02); l.kutu(0, 4.32, 0, 2.6, .08, .3, '#fff', .02); const isik = new T.Mesh(l.geo(), new T.MeshBasicMaterial({ color: RENK.neon })); temizlenecek.push(isik.material); g.add(isik);
    const c = tuvalYap(256, 64), k = c.getContext('2d'); k.fillStyle = '#fff'; k.font = F(38, 680); k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(id[4] + '. kapı', 128, 34); const y = duzlem(2.4, .6, new T.MeshBasicMaterial({ map: doku(c), transparent: true })); temizlenecek.push(y.material); y.position.set(yonZ ? 0 : 0, 4.71, .41); g.add(y);
    if (!yonZ) { const y2 = y.clone(); y2.position.z = -.41; y2.rotation.y = Math.PI; g.add(y2); }
    const tr = duzlem(2.9, 3.3, new T.MeshBasicMaterial({ color: RENK.neon, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })); temizlenecek.push(tr.material); tr.position.y = 2.55; g.add(tr);
    dunya.add(g); kemerler.push({ id, g, isik, tr, x, z }); return g;
  }
  function telefonKur(x, z) {
    const g = new T.Group(); g.position.set(x, 0, z); const s = new Yapi(); s.plaka(0, 0, 0, dar ? 10.2 : 12.4, 6.4, .5, RENK.beyaz, .95, .1); const ara = dar ? 3.1 : 3.7, l = [['Instagram', 1], ['YouTube', 1], ['TikTok', 0]]; const ekr = [];
    l.forEach(([ad, bag], i) => {
      const X = (i - 1) * ara;
      if (bag) { s.kutu(X, .5, -.4, 2.7, 5.4, .36, RENK.koyu, .17, 0, 2); s.kutu(X, .5, -.4, 3.0, .3, 1.5, '#eef0f3', .12); }
      const c = tuvalYap(240, 500), m = new T.MeshBasicMaterial({ map: doku(c, false), transparent: !bag }); temizlenecek.push(m); const p = duzlem(2.44, 5.1, m); p.position.set(X, 3.2, -.4 + (bag ? .19 : 0)); g.add(p); ekr.push({ ad, bag, c, m });
      if (!bag) { const k = c.getContext('2d'); k.clearRect(0, 0, 240, 500); k.setLineDash([18, 14]); k.lineWidth = 6; k.lineCap = 'round'; k.strokeStyle = '#a9aebb'; k.fillStyle = 'rgba(255,255,255,.7)'; yk(k, 6, 6, 228, 488, 30); k.fill(); k.stroke(); k.fillStyle = '#6f7584'; k.textAlign = 'center'; k.font = F(34, 650); k.fillText(ad, 120, 230); k.font = F(23, 520); k.fillText('bağlı değil', 120, 272); m.map.needsUpdate = true; }
    });
    g.add(s.mat()); dunya.add(g);
    const r = { id: 'vitrin', e: EKIP.find((q) => q.id === 'vitrin'), g, x, z, y: 0, w: dar ? 10.2 : 12.4, d: 6.4, ekr, yuk: 0, hedefYuk: 0, anim: [], h: 5.9, dis: new T.Group() };
    const hc = tuvalYap(256, 256), k = hc.getContext('2d'); k.strokeStyle = RENK.neon; k.lineWidth = 9; yk(k, 14, 14, 228, 228, 34); k.stroke(); k.fillStyle = 'rgba(255,116,25,.12)'; k.fill(); r.halka = duzlem(r.w + 1.3, r.d + 1.3, new T.MeshBasicMaterial({ map: doku(hc), transparent: true, opacity: 0, depthWrite: false })); r.halka.rotation.x = -Math.PI / 2; r.halka.position.y = .03; r.halka.visible = false; r.dis.position.set(x, 0, z); r.dis.add(r.halka); dunya.add(r.dis);
    odalar.vitrin = r; telefonlar = r; telefonCiz(); return r;
  }
  function telefonCiz() {
    if (!telefonlar) return; const s = ['mt', 'gu', 'hi', 'mh'];
    telefonlar.ekr.forEach((e, k) => {
      if (!e.bag) return; const g = e.c.getContext('2d'); g.setLineDash([]); g.fillStyle = '#fff'; g.fillRect(0, 0, 240, 500); const kay = (saat * 16 + k * 170) % (4 * 372);
      g.save(); g.beginPath(); g.rect(0, 58, 240, 442); g.clip();
      for (let i = -1; i < 5; i++) { const y = 62 + i * 372 - kay + 372, m = s[((i % 4) + 4) % 4]; if (y > 500 || y < -372) continue; const im = imgeler[(k && m === 'gu') ? 'mt' : m]; if (im) { g.save(); yk(g, 14, y, 212, 354, 16); g.clip(); g.drawImage(im, 14, y, 212, 377); g.restore(); } }
      g.restore(); g.fillStyle = 'rgba(255,255,255,.96)'; g.fillRect(0, 0, 240, 58); g.fillStyle = RENK.koyu; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = F(29, 700); g.fillText(e.ad, 120, 34); e.m.map.needsUpdate = true;
    });
  }

  /* ---------- Müdür ve Tugay ---------- */
  function mudurKur(x, z, Y) {
    const e = EKIP.find((q) => q.id === 'mudur'), g = new T.Group(), W = 14.4, D = 8.4; g.position.set(x, Y, z); const s = new Yapi(), n = new Yapi();
    s.plaka(0, -.7, 0, W, D, .7, RENK.beyaz, 1.7, .14); n.plaka(0, -.42, 0, W + .06, D + .06, .12, RENK.neon, 1.72, .02);
    [[-5.4, -2.6], [5.4, -2.6], [-5.4, 2.6], [5.4, 2.6]].forEach(([a, b]) => { s.sil(a, -Y, b, .3, .42, Y - .6, '#eef0f3', 18); });
    s.kutu(0, 0, 1.7, 6.2, 1.15, 1.2, '#ffffff', .16); s.kutu(0, 1.15, 1.7, 6.6, .18, 1.6, RENK.murekkep, .08); n.kutu(0, .5, 2.32, 5.2, .09, .05, RENK.neon, .02);
    s.kutu(-2.2, 1.33, 1.8, 1.0, .06, .7, '#ffffff', .02, .2); s.kutu(2.3, 1.33, 1.7, .5, .42, .5, RENK.neon, .1, .4);
    const c = tuvalYap(1056, 288); const tx = doku(c, false), m = new T.MeshBasicMaterial({ map: tx }); temizlenecek.push(m); const ekr = { c, g: c.getContext('2d'), t: tx };
    [-1, 0, 1].forEach((i) => { const p = duzlem(3.9, 3.19, m), u = p.geometry.attributes.uv; for (let q = 0; q < 4; q++) u.setX(q, (u.getX(q) + i + 1) / 3); const a = -i * .3, px = i * 4.25, pz = -2.8 + Math.abs(i) * .55; p.position.set(px + Math.sin(a) * .13, 2.75, pz + Math.cos(a) * .13); p.rotation.y = a; g.add(p); s.kutu(px, 1.02, pz, 4.15, 3.46, .2, RENK.koyu, .14, a, 2); s.sil(px, 0, pz, .1, .14, 1.1, '#8a91a2', 12); });
    const rb = robot({ kravat: true, olcek: 1.22 }); rb.g.position.set(0, .02, .1); g.add(rb.g);
    [[-6.1, 2.9], [6.1, 2.9]].forEach(([a, b]) => { s.sil(a, 0, b, .42, .34, .7, '#ffffff', 20); [[0, 1.25, 0, .5], [.3, 1.0, .2, .36], [-.26, 1.05, .18, .38], [.05, 1.0, -.3, .36]].forEach((q) => s.kure(a + q[0], q[1], b + q[2], q[3], '#3a558f')); });
    g.add(s.mat(), n.isik()); dunya.add(g);
    const r = { id: 'mudur', e, g, x, z, y: Y, w: W, d: D, robotlar: [rb], anim: [], ekran3: ekr, yuk: 0, hedefYuk: 0, h: 4.6, taban: .02, dis: new T.Group() }; odalar.mudur = r; return r;
  }
  function mudurEkran() {
    const r = odalar.mudur; if (!r) return; const { g, c, t } = r.ekran3; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = RENK.koyu; g.fillRect(0, 0, c.width, c.height);
    const mk = canli.marka; g.fillStyle = '#9faac4'; g.font = F(24, 560); g.fillText('Önümüzdeki günler', 26, 38);
    const sira = Object.keys(mk), ara = Math.min(50, 215 / sira.length); sira.forEach((q, i) => { const m = MARKALAR.find((z) => z.id === q), y = 86 + i * ara, v = mk[q].gun; g.fillStyle = '#fff'; g.font = F(23, 600); g.fillText(m.kisa, 26, y); for (let k = 0; k < 7; k++) { g.fillStyle = k < v ? (v <= 3 ? RENK.turuncu : RENK.iyi) : '#1e2f59'; yk(g, 168 + k * 21, y - 13, 16, 26, 5); g.fill(); } });
    g.textAlign = 'center'; g.fillStyle = '#9faac4'; g.font = F(24, 560); g.fillText('Onayını bekleyen', 528, 38); g.fillStyle = canli.onay ? RENK.neon : RENK.iyi; g.font = F(140, 720); g.fillText(String(canli.onay || 0), 528, 158); g.fillStyle = '#d0d8e9'; g.font = F(24, 540); g.fillText('video', 528, 250);
    g.textAlign = 'left'; g.fillStyle = '#9faac4'; g.font = F(24, 560); g.fillText('Sıradaki iş', 730, 38); g.fillStyle = '#fff'; g.font = F(64, 700); g.fillText(canli.siradaki ? canli.siradaki.saat.replace(':', '.') : '', 728, 104); g.font = F(26, 580); g.fillStyle = RENK.neon; if (canli.siradaki) satirla(g, canli.siradaki.ad, 300).slice(0, 2).forEach((s, i) => g.fillText(s, 730, 164 + i * 32)); g.fillStyle = '#9faac4'; g.font = F(22); if (canli.siradaki) g.fillText(canli.siradaki.kalan, 730, 246); t.needsUpdate = true;
  }
  function tugayKur(x, z, Y) {
    const e = EKIP.find((q) => q.id === 'tugay'), g = new T.Group(); g.position.set(x, Y, z); const s = new Yapi(), n = new Yapi(), W = 7.0, D = 7.0;
    s.sil(0, -.7, 0, 3.5, 3.4, .7, RENK.beyaz, 48); n.sil(0, -.42, 0, 3.53, 3.53, .12, RENK.neon, 48); s.sil(0, -Y, 0, .5, .9, Y - .6, '#eef0f3', 24);
    s.kutu(.1, .0, -.5, 2.3, .75, 2.0, RENK.neon, .3, 0, 2); s.kutu(.1, .4, -1.35, 2.3, 1.7, .55, RENK.neon, .26, 0, 2); s.kutu(-.95, .4, -.5, .42, .85, 1.9, RENK.neon, .2, 0, 2); s.kutu(1.15, .4, -.5, .42, .85, 1.9, RENK.neon, .2, 0, 2);
    // Tugay: sahnedeki tek insan
    s.kutu(.1, .72, -.55, 1.02, 1.12, .7, '#ffffff', .3, 0, 2); s.kutu(-.16, .66, .25, .36, .32, 1.15, RENK.murekkep, .14, 0, 2); s.kutu(.36, .66, .25, .36, .32, 1.15, RENK.murekkep, .14, 0, 2); s.kutu(-.16, 0, .72, .32, .72, .36, RENK.murekkep, .12); s.kutu(.36, 0, .72, .32, .72, .36, RENK.murekkep, .12); s.kutu(-.16, 0, .86, .34, .2, .56, '#ffffff', .09); s.kutu(.36, 0, .86, .34, .2, .56, '#ffffff', .09);
    s.ekle(sekil('kl2', () => new T.CapsuleGeometry(.14, .5, 4, 10)), -.36, 1.42, -.08, '#ffffff', -1.0, 0, .3); s.ekle(sekil('kl2', () => null), .56, 1.42, -.08, '#ffffff', -1.0, 0, -.3); s.kutu(.1, 1.3, .3, .42, .74, .07, RENK.koyu, .05); s.sil(.1, 1.8, -.55, .17, .19, .22, '#d9a47e', 14);
    const kf = new T.Group(), k = new Yapi(); k.kure(0, 0, 0, .46, '#e3b08a', [1, 1.08, 1]); k.ekle(sekil('sac', () => new T.SphereGeometry(.5, 24, 14, 0, Math.PI * 2, 0, 1.45)), 0, .07, -.05, '#1d1712', -.28); k.kutu(.16, -.02, .42, .07, .1, .05, '#1d1712', .02); k.kutu(-.16, -.02, .42, .07, .1, .05, '#1d1712', .02); kf.add(k.mat()); kf.position.set(.1, 2.36, -.52); g.add(kf);
    s.sil(2.1, 0, .9, .55, .5, .7, '#ffffff', 24); s.sil(2.1, .7, .9, .2, .16, .28, '#ffffff', 16); n.sil(2.1, .97, .9, .15, .15, .02, '#7a4a28', 16);
    s.sil(-2.3, 0, -.9, .42, .34, .7, '#ffffff', 20); [[0, 1.3, 0, .52], [.3, 1.0, .2, .36], [-.28, 1.02, .15, .38]].forEach((q) => s.kure(-2.3 + q[0], q[1], -.9 + q[2], q[3], '#3a558f'));
    g.add(s.mat(), n.isik()); dunya.add(g);
    const r = { id: 'tugay', e, g, x, z, y: Y, w: W, d: D, anim: [(t) => { kf.rotation.x = .16 + Math.sin(t * .7) * .07; kf.rotation.y = Math.sin(t * .37) * .28; }], yuk: 0, hedefYuk: 0, h: 3.2, dis: new T.Group() }; odalar.tugay = r; return r;
  }

  /* Havada giden bağ (tüp) */
  function yay(a, b, yuk, renk, kalin = .09, sik = 7, guc = 1, hiz = .3) {
    const p = new T.Vector3(...a), q = new T.Vector3(...b), l = p.distanceTo(q), o = p.clone().lerp(q, .5); o.y = Math.max(p.y, q.y) + yuk; const e = new T.CatmullRomCurve3([p, p.clone().lerp(o, .5).setY(p.y + (o.y - p.y) * .78), o, q.clone().lerp(o, .5).setY(q.y + (o.y - q.y) * .78), q]);
    const g = new T.TubeGeometry(e, 48, kalin, 8, false), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * l); return new T.Mesh(g, akim(renk, guc, sik, hiz, .55));
  }
  let baglar = null, kartOlcek = 1, donusYay = {}, ucan = null;
  function tepe(id) { const r = odalar[id]; if (!r) return null; const b = r.robotlar && r.robotlar[0]; if (b) { const o = b.g.scale.x; return [r.x + b.g.position.x, r.y + (r.taban || 0) + 2.95 * o, r.z + b.g.position.z]; } return [r.x, r.y + (r.h || 2.4), r.z]; }
  function baglariKur() {
    if (baglar) { dunya.remove(baglar); baglar.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); baglar = null; }
    if (!secili || !odalar[secili]) return; baglar = new T.Group(); const e = odalar[secili].e, bu = tepe(secili);
    const koy = (a, b, r, y) => baglar.add(yay(a, b, y, r, dar ? .085 : .075, 8, 1, .34)), dl = (f) => MARKALAR.filter((m) => markaSec ? m.id === markaSec : !m.bos).forEach((m) => { const d = dolaplar[m.id]; if (d) f([d.x + .6, 8.7, d.z], m.renk); });
    (e.alir || []).forEach(([, k]) => { if (k === 'veri') dl((p, r) => koy(p, bu, r, 3.2)); else if (tepe(k) && !(k === 'tugay' || secili === 'tugay')) koy(tepe(k), bu, RENK.yesil, 2.6); });
    (e.verir || []).forEach(([, k]) => { if (k !== 'veri' && tepe(k) && !(k === 'tugay' || secili === 'tugay')) koy(bu, tepe(k), RENK.neon, 4.2); });
    DONUSLER.forEach((q) => { if (q.kimden !== 'analist' && (q.kimden === secili || q.kime === secili) && tepe(q.kimden) && tepe(q.kime)) koy(tepe(q.kimden), tepe(q.kime), RENK.turuncu, 6.4); });
    dunya.add(baglar);
  }

  /* ---------- Sahneyi kur ---------- */
  function temizle() {
    for (const q of temizlenecek) q.dispose && q.dispose(); temizlenecek = []; kartDoku = {}; sekiller.clear();
    if (mat) Object.values(mat).forEach((m) => m.dispose()); odalar = {}; dolaplar = {}; kartlar = []; izler = []; kemerler = []; baglar = null; etiketKap.textContent = ''; etiketler = {};
    if (dunya) sahne.remove(dunya);
  }
  function insa() {
    temizle(); malzemeler(); dunya = new T.Group(); sahne.add(dunya); const Y = yerlesim();
    // Zemin: noktalı kâğıt ve gölge
    const c = tuvalYap(64, 64), k = c.getContext('2d'); k.fillStyle = 'rgba(20,33,61,.17)'; k.beginPath(); k.arc(32, 32, 3.1, 0, 7); k.fill(); const nt = doku(c); nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.repeat.set(140, 140);
    const zm = duzlem(238, 238, new T.MeshBasicMaterial({ map: nt, transparent: true, depthWrite: false })); zm.rotation.x = -Math.PI / 2; zm.position.set(20, -.02, 20); zm.renderOrder = -3; dunya.add(zm); temizlenecek.push(zm.material);
    const gl = duzlem(260, 260, mat.gola); gl.rotation.x = -Math.PI / 2; gl.position.set(20, 0, 20); gl.receiveShadow = true; gl.renderOrder = -2; dunya.add(gl);
    // Bant
    yol = yolYap(Y.kose, 2.6); kartOlcek = Y.kart; const bc = tuvalYap(128, 128), bg = bc.getContext('2d'); bg.fillStyle = '#131e38'; bg.fillRect(0, 0, 128, 128); bg.strokeStyle = RENK.neon; bg.lineWidth = 9; bg.lineCap = 'round'; bg.lineJoin = 'round'; bg.globalAlpha = .9; bg.beginPath(); bg.moveTo(52, 40); bg.lineTo(76, 64); bg.lineTo(52, 88); bg.stroke();
    const bt = doku(bc); bt.wrapS = T.RepeatWrapping; bt.repeat.x = 1; const bantM = new T.MeshBasicMaterial({ map: bt }); temizlenecek.push(bantM); const bu = new T.Mesh(serit(yol, [[-.95, .92], [.95, .92]], 1.9), bantM); bu.material.side = T.DoubleSide; dunya.add(bu); dunya.bant = bt;
    const ky = new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide }); temizlenecek.push(ky);
    for (const q of [[[-.95, .93], [-.95, 1.06], [-1.2, 1.06], [-1.2, .42]], [[1.2, .42], [1.2, 1.06], [.95, 1.06], [.95, .93]]]) { const m = new T.Mesh(serit(yol, q), ky); m.castShadow = m.receiveShadow = true; dunya.add(m); }
    const ay = new Yapi(); for (let s = 1.5; s < yol.boy; s += 4.4) { const [a, b] = yolda(yol, s); ay.kutu(a, 0, b, .9, .5, .9, '#e8eaef', .12); } dunya.add(ay.mat());
    // Odalar
    for (const [id, [x, z]] of Object.entries(Y.oda)) { const r = oda(id, x, z); ESYA[id](r); odaBitir(r); }
    { const r = oda('teknik', Y.teknik[0], Y.teknik[1], { w: 5.2, d: 5.0, ekran: false }); r.s = new Yapi(); r.s.plaka(0, 0, 0, 5.2, 5.0, .5, RENK.beyaz, .9, .1); ESYA.teknik(r); odaBitir(r); }
    for (const [id, [x, z]] of Object.entries(Y.plan)) { const r = oda(id, x, z, { w: 6.4, d: 6.4, ekran: false }); (r.plan ? ESYA.plan : ESYA[id])(r); odaBitir(r); }
    telefonKur(...Y.vitrin); mudurKur(...Y.mudur, Y.mudurY); tugayKur(...Y.tugay, Y.tugayY);
    MARKALAR.forEach((m, i) => dolap(m, ...Y.dolap[i]));
    // Kapılar
    for (const [id, [x, z]] of Object.entries(Y.kapi)) { const a = enYakin(yol, x, z), [x1, z1] = yolda(yol, a - .2), [x2, z2] = yolda(yol, a + .2); kemer(id, x, z, Math.abs(z2 - z1) > Math.abs(x2 - x1)); }
    // Onay engeli
    { const [ox, oz] = Y.oda.onay, a = enYakin(yol, ox, oz + 5.75) + 1.9, [x, z] = yolda(yol, a), [x2, z2] = yolda(yol, a + .3), dx = Math.abs(x2 - x) > Math.abs(z2 - z); const g = new T.Group(); g.position.set(x, 0, z); if (!dx) g.rotation.y = -Math.PI / 2; const s = new Yapi(); s.kutu(0, 0, -1.65, .7, 2.0, .6, RENK.beyaz, .14); g.add(s.mat()); const kol = new T.Group(), kk = new Yapi(); for (let i = 0; i < 6; i++) kk.kutu(0, -.09, .28 + i * .52, .2, .2, .52, i % 2 ? '#ffffff' : RENK.turuncu, .03); kol.add(kk.mat()); kol.position.set(0, 1.75, -1.65); g.add(kol); dunya.add(g); engel = { g, kol, a: 0 }; }
    // Yerdeki izler: her marka için kendi renginde bir hat, dolaptan çıkar bandın yanından gider
    const izli = MARKALAR.filter((m) => !m.bos); izli.forEach((m, i) => {
      const d = dolaplar[m.id], kay = 1.55 + i * .34, bas = Y.kose[0], x0 = bas[0] + kay, z0 = bas[1] + kay, on = d.x + DOLAP.d / 2 + .55; let kose;
      if (!dar) { const gx = Y.izGiris + i * .55; kose = [[on, d.z], [gx, d.z], [gx, z0], ...Y.kose.slice(1).map(([a, b]) => [a + kay, b + kay])]; }
      else { const gx = on + .9 + (izli.length - 1 - i) * .32; kose = [[on, d.z], [gx, d.z], [gx, z0], ...Y.kose.slice(1).map(([a, b], k, l) => [a + (k === l.length - 1 ? 0 : kay), b + kay])]; }
      const y = yolYap(kose, 1.6 - i * .1), g = serit(y, [[-.085, .035], [.085, .035]]), mt = akim(m.renk, 1, 15, .13, .42); const ms = new T.Mesh(g, mt); ms.renderOrder = -1; dunya.add(ms); izler.push({ m: m.id, mt });
    });
    // Müdür'den Tugay'a ve sahaya giden hatlar
    { const a = odalar.mudur, b = odalar.tugay, p = [a.x + (dar ? 4.6 : 6.9), a.y - .1, a.z - (dar ? 3.9 : 1.0)], q = [b.x - (dar ? 2.2 : 3.3), b.y - .1, b.z + (dar ? 2.5 : .4)]; const e = new T.LineCurve3(new T.Vector3(...p), new T.Vector3(...q)), t1 = new T.Mesh(new T.TubeGeometry(e, 12, .3, 12), akim(RENK.neon, 1, .62, .42, 1, '#ffffff')); dunya.add(t1); temizlenecek.push(t1.geometry);
      const h = [a.x, a.y - .7, a.z], v = tepe('marka'), t2 = yay([a.x - 6, a.y - .2, a.z + 2.4], [v[0], v[1] - .1, v[2] - 2.6], 1.6, RENK.neon, .12, 7, 1, .3); dunya.add(t2); temizlenecek.push(t2.geometry); }
    // Kapıdan geri dönen iş: yalnız "Düzelt" anında görünür
    donusYay = {}; for (const [k, h] of [['kapi1', 'senaryo'], ['kapi2', 'gorsel'], ['kapi3', 'kurgu']]) { const m = yay([Y.kapi[k][0], 5.0, Y.kapi[k][1]], tepe(h), 2.2, RENK.turuncu, .1, 5, 0, .8); m.visible = false; dunya.add(m); donusYay[k] = m; }
    // İstasyonlar
    istasyon = AKIS.map((q) => { const r = odalar[q.id], kp = Y.kapi[q.id]; if (q.id === 'vitrin') return yol.boy - .9; return kp ? enYakin(yol, kp[0], kp[1]) : enYakin(yol, r.x + (r.id === 'onay' ? .0 : .7), r.z + (dar ? .3 : 5.75)); });
    if (dar) AKIS.forEach((q, i) => { const r = odalar[q.id]; if (r && q.id !== 'vitrin') { const s = enYakin(yol, r.x, r.z); istasyon[i] = s; } });
    // Ledler
    const lg = kutuGeo(.05, .1, .16, .02, 1), n = 150, lm = new T.InstancedMesh(lg, new T.MeshBasicMaterial(), n); temizlenecek.push(lm.material); let q = 0; const lr = [];
    MARKALAR.filter((m) => !m.bos).forEach((m) => { const d = dolaplar[m.id]; KAYNAKLAR.forEach((ky, i) => { if (ky.h[m.id].d !== 'bagli') return; const sat = 11, bh = ((872 - 98 - 24 - 14) / sat), Yp = 112 + Math.floor(i / 2) * bh + (bh - 9) / 2, Xp = 24 + (i % 2) * 223 + 195; for (let z = 0; z < 2 && q < n; z++) { M.makeTranslation(d.x + DOLAP.d / 2 + .03, .4 + .1 + (872 - Yp) / 872 * (DOLAP.h - .2), d.z + (DOLAP.w - .2) * (.5 - (Xp + z * 13) / 480)); lm.setMatrixAt(q, M); lm.setColorAt(q, C.set(RENK.neon)); lr.push(m.id); q++; } }); });
    lm.count = q; lm.instanceMatrix.needsUpdate = true; dunya.add(lm); ledler = { lm, lr };
    ucan = ucanYap();
    // Kartlar
    for (let i = 0; i < 7; i++) kartlar.push(kartYap());
    etiketKur(); imgeKoy(); cizer.shadowMap.needsUpdate = true; ekranlariCiz(true); hesapSigdir(); if (secili) secimUygula(); markaUygula();
  }
  function imgeKoy() { const l = ['mt', 'mh', 'gu', 'hi']; const ta = (m, w, h) => { const im = imgeler[m]; if (!im) return null; const c = tuvalYap(w, h); c.getContext('2d').drawImage(im, 0, 0, w, h); return doku(c); }; ['gorsel', 'kapak'].forEach((id) => { const r = odalar[id]; if (r && r.kareler) r.kareler.forEach((p, i) => { const t = ta(l[i], 162, 288); if (t) { p.material.map = t; p.material.color.set('#fff'); p.material.needsUpdate = true; } }); }); }
  function ekranlariCiz(hepsi) { if (hepsi) { Object.values(odalar).forEach(ekranCiz); mudurEkran(); telefonCiz(); return; } }

  /* ---------- Etiketler ---------- */
  function etiketKur() {
    const ekle = (id, ad, no, durum, yer, sinif, kisa) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'etk ' + (sinif || ''); b.dataset.id = id; b.id = 'etk-' + id;
      if (no) { const i = document.createElement('i'); i.textContent = no; b.append(i); } const yz = (t, c) => { const s = document.createElement('span'); s.textContent = t; if (c) s.className = c; b.append(s); }; if (kisa) { yz(ad, 'u'); yz(kisa, 'k'); b.setAttribute('aria-label', ad); } else yz(ad); const n = document.createElement('b'); n.hidden = true; b.append(n);
      b.dataset.durum = durum; b.addEventListener('focus', () => { if (b.matches(':focus-visible')) uzeriYap(id); }); b.addEventListener('keydown', (o) => { if (o.key === 'Enter' || o.key === ' ') { o.preventDefault(); olay.sec && olay.sec(id); } }); etiketKap.append(b); etiketler[id] = { b, yer, n };
    };
    const sira = ['tugay', 'mudur', ...EKIP.filter((q) => !['tugay', 'mudur'].includes(q.id)).map((q) => q.id)];
    for (const id of sira) { const r = odalar[id]; if (!r) continue; const y = id === 'mudur' ? r.y + 5.4 : id === 'tugay' ? r.y + 3.9 : id === 'vitrin' ? 6.7 : r.plan ? 3.3 : id === 'teknik' ? 3.7 : 4.0; ekle(id, r.e.ad, r.e.no, r.e.durum, [r.x + (id === 'mudur' || id === 'tugay' || id === 'vitrin' || r.plan ? 0 : .3), y, r.z - (id === 'mudur' ? 2.6 : id === 'tugay' ? .5 : r.plan || id === 'teknik' ? .3 : id === 'vitrin' ? .4 : 3.0)], id === 'mudur' ? 'buyuk' : id === 'tugay' ? 'insan' : r.plan ? 'plan' : '', r.e.kisa); }
    MARKALAR.forEach((m) => { const d = dolaplar[m.id]; ekle('d-' + m.id, m.ad, '', m.bos ? 'plan' : 'calisiyor', [d.x, DOLAP.h + 1.5, d.z], 'dolap'); etiketler['d-' + m.id].b.style.setProperty('--mr', m.renk); });
    notlar(notSayisi); etiketOlc(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(etiketOlc);
  }
  function etiketYaz() {
    const cx = merkez()[0], cy = merkez()[1], [mu, mv] = uv(kam.x, 0, kam.z), kucuk = kam.o < 11.5, cok = kam.o < 7.5;
    if (kucuk !== etiketKap.classList.contains('kucuk') || cok !== etiketKap.classList.contains('cokkucuk')) { etiketKap.classList.toggle('kucuk', kucuk); etiketKap.classList.toggle('cokkucuk', cok); requestAnimationFrame(etiketOlc); }
    const yk = kam.o > rahat() * 1.12 || (gez && acilis && kaymis(mu, mv)); if (yk !== yakinda) { yakinda = yk; kap.classList.toggle('yakinda', yk); }
    for (const id in etiketler) { const e = etiketler[id], r = odalar[id] || dolaplar[id.slice(2)], [u, v] = uv(e.yer[0], e.yer[1] + (r ? r.yuk : 0), e.yer[2]), X = cx + (u - mu) * kam.o, Y = cy + (v - mv) * kam.o; const g = X > -120 && X < en + 120 && Y > -40 && Y < boy + 60; e.b.style.visibility = g ? 'visible' : 'hidden'; if (g) { const y = (e.w || 0) / 2 + 6, X2 = X > -10 && X < en + 10 ? kis(y, X, en - y) : X; e.b.style.transform = `translate(${X2.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`; } }
  }
  function etiketOlc() { for (const id in etiketler) etiketler[id].w = etiketler[id].b.offsetWidth; kam.kirli = true; }

  /* ---------- Kamera ---------- */
  const merkez = () => [bos.sol + (en - bos.sol - bos.sag) / 2, bos.ust + (boy - bos.ust - bos.alt) / 2];
  /* Gezme kipi (telefon, tablet): sahne ekrana sığdırılmaz, okunur boyda durur. Görüntüyü yalnız parmak gezdirir; kart açılıp kapanınca yerinden oynamaz. */
  const GEZ_O = 19;
  let sinir = null, sigO = 10, yakinda = false, gez = false, acilis = null;
  const rahat = () => gez ? Math.max(sigO, GEZ_O) : sigO;
  /* Boş alan değişince (kart, adres çubuğu) ekrandaki görüntüyü aynı noktada tutar */
  function yerinde(degis) { const [x0, y0] = merkez(); degis(); const [x1, y1] = merkez(), kay = (x, z, o) => { const [u, v] = uv(x, 0, z); return xz(u + (x1 - x0) / o, v + (y1 - y0) / o); }; const o = kam.o; [kam.hx, kam.hz] = kay(kam.hx, kam.hz, o); [kam.x, kam.z] = kay(kam.x, kam.z, o); }
  /* Seçilen kutu kartın altında ya da ekranın dışındaysa görünene kadar kaydırır; görünüyorsa hiç oynatmaz, boyu değiştirmez */
  function goster(id, an) {
    const r = odalar[id] || dolaplar[id.slice(2)]; if (!r) return; const o = kam.ho, h = r.m ? DOLAP.h : (r.h || 3), [u, v] = uv(r.x, r.y + h * .42, r.z), [mu, mv] = uv(kam.hx, 0, kam.hz), W = (en - bos.sol - bos.sag) / o / 2, H = (boy - bos.ust - bos.alt) / o / 2, gw = Math.min(W, (r.w + r.d) / K2 / 2 + 6 / o), gh = Math.min(H, ((r.w + r.d) * YX + h * YY + 3) / 2);
    const yn = (m, h, g, s) => s - g < m - h ? s - g + h : s + g > m + h ? s + g - h : m, U = yn(mu, W, gw, u), V = yn(mv, H, gh, v); if (Math.abs(U - mu) + Math.abs(V - mv) > .05) git(U, V, o, an);
  }
  /* Bütün ajansı göster; zaten öyleyse okunur boya dön */
  function genel() { if (kam.ho > sigO * 1.06) { const [a, b, c, d] = sinir, gor = (boy - bos.ust - bos.alt) / sigO / 2, v = uv(kam.hx, 0, kam.hz)[1]; git((a + c) / 2, d - b < gor * 2 ? (b + d) / 2 : kis(b + gor - .3, v, d - gor + .3), sigO); } else sigdir(); }
  const kaymis = (u, v) => { const [cx, cy] = merkez(); return Math.hypot(u - acilis[0] - (cx - acilisM[0]) / kam.o, v - acilis[1] - (cy - acilisM[1]) / kam.o) * kam.o > 60; }; let acilisM = [0, 0];
  function kutuUV(l) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y, z] of l) { const [u, v] = uv(x, y, z); a = Math.min(a, u); c = Math.max(c, u); b = Math.min(b, v); d = Math.max(d, v); } return [a, b, c, d]; }
  function hesapSigdir() {
    const l = []; for (const r of [...Object.values(odalar), ...Object.values(dolaplar)]) { const h = r.m ? DOLAP.h + 2.2 : (r.y + (r.h || 3) + 1.4); for (const a of [-1, 1]) for (const b of [-1, 1]) { l.push([r.x + a * r.w / 2, 0, r.z + b * r.d / 2]); } l.push([r.x, h, r.z]); }
    sinir = kutuUV(l); const w = en - bos.sol - bos.sag - 28, h = boy - bos.ust - bos.alt - 20; sigO = dar ? w / (sinir[2] - sinir[0]) : Math.min(w / (sinir[2] - sinir[0]), h / (sinir[3] - sinir[1]));
  }
  function git(u, v, o, an) { const [x, z] = xz(u, v); kam.hx = x; kam.hz = z; kam.ho = o; if (an || azHareket) { kam.x = x; kam.z = z; kam.o = o; } kam.kirli = true; uyan(); }
  function sigdir(an) { if (!dunya) return; /* sayfa Akış ya da Kaynaklar'da açıldıysa sahne henüz kurulmadı */ hesapSigdir(); const [a, b, c, d] = sinir, o = rahat();
    if (o > sigO * 1.02) { const r = odalar.mudur, [u, v] = uv(r.x, r.y + 2, r.z), W = (en - bos.sol - bos.sag) / o / 2, H = (boy - bos.ust - bos.alt) / o / 2; acilis = [kis(Math.min(a + W, (a + c) / 2) - .5, u + 1, Math.max(c - W, (a + c) / 2) + .5), Math.max(b + H - .3, v)]; acilisM = merkez(); git(...acilis, o, an); return; }
    acilis = null; if (dar) { const gor = (boy - bos.ust - bos.alt) / sigO; git((a + c) / 2, b + Math.min(gor / 2, (d - b) / 2) - .3, sigO, an); } else git((a + c) / 2, (b + d) / 2, sigO, an); }
  function odak(id, an) {
    const r = odalar[id] || dolaplar[id.slice(2)]; if (!r) return; const h = r.m ? DOLAP.h : (r.h || 3), [u, v] = uv(r.x, r.y + h * .42, r.z), w = en - bos.sol - bos.sag, hh = boy - bos.ust - bos.alt, gw = (r.w + r.d) / K2 * 1.45, gh = (r.w + r.d) * YX * 1.15 + h * YY + 3.4; git(u, v, kis(sigO, Math.min(w / gw, hh / gh), 54), an);
  }
  function siniraCek() { const [u, v] = uv(kam.hx, 0, kam.hz), [a, b, c, d] = sinir; const U = kis(a - 2, u, c + 2), VV = kis(b - 2, v, d + 2); if (U !== u || VV !== v) { const [x, z] = xz(U, VV); kam.hx = x; kam.hz = z; } }
  function kameraYaz() { const [cx, cy] = merkez(), o = kam.o; kamera.left = -cx / o; kamera.right = (en - cx) / o; kamera.top = cy / o; kamera.bottom = -(boy - cy) / o; kamera.position.set(kam.x + 120, 120, kam.z + 120); kamera.lookAt(kam.x, 0, kam.z); kamera.updateProjectionMatrix(); etiketYaz(); }

  /* ---------- Hareket ---------- */
  const VURUS = 5.4, GIT = 1.9;
  let sonLed = 0, ekrSira = 0, bantKay = 0, sonAdim = -1;
  const siraM = ['mt', 'gu', 'hi', 'mh'];
  function kartOyna(dt) {
    const n = istasyon.length, f = saat % VURUS, a = Math.floor(saat / VURUS), hr = yum(f / GIT), etk = {};
    let bekleyen = false, hiz = 0;
    if (rehberDurum) {
      const R = rehberDurum, h = istasyon[R.i], k = kartlar[0]; const fark = h - R.s; const ad = Math.sign(fark) * Math.min(Math.abs(fark), dt * (6 + Math.abs(fark) * 1.6)); R.s += ad; hiz = ad / Math.max(dt, .001); const var_ = Math.abs(h - R.s) < .05; R.dur = var_ ? (R.dur || 0) + dt : 0; if (!var_) R.dur = 0;
      kartlar.forEach((q, i) => { if (i) q.g.visible = false; }); k.g.visible = true; const bk = AKIS[R.i].kim ? 2.5 : 1.1, as = R.dur > bk || R.gectim >= R.i ? R.i : Math.max(0, R.i - 1); if (R.dur > bk) R.gectim = Math.max(R.gectim, R.i); kartGiydir(k, R.marka, ASAMA[as]); yerKoy(k, R.s, R.dur > bk - .15 && R.dur < bk + .4 ? (R.dur - bk + .15) / .55 : 0, 1.12); etk[AKIS[R.i].id] = var_ ? 1 : .25; bekleyen = AKIS[R.i].id === 'onay' && ORNEK[R.marka].son.startsWith('Onay');
    } else {
      hiz = f < GIT ? 5 * Math.sin(f / GIT * Math.PI) : 0;
      kartlar.forEach((k, j) => {
        const top = kartlar.length * 2, konum = ((j * 2 + a) % top + top) % top, tur = Math.floor((j * 2 + a) / top); const m = ORNEK[markaSec] ? markaSec : siraM[(j + tur * 3) % 4];
        if (konum >= n) { k.g.visible = false; return; } k.g.visible = true; const s0 = konum ? istasyon[konum - 1] : istasyon[0] - 2.6, s1 = istasyon[konum], s = s0 + (s1 - s0) * hr, bit = f > VURUS - .75; kartGiydir(k, m, ASAMA[bit ? konum : Math.max(0, konum - 1)]); const dn = bit ? 0 : f > VURUS - 1.3 ? (f - (VURUS - 1.3)) / .55 : 0; yerKoy(k, s, dn, konum === 0 ? yum(f / .7) : konum === n - 1 && f > VURUS - .5 ? 1 - yum((f - VURUS + .5) / .5) : 1);
        if (f > GIT * .8) etk[AKIS[konum].id] = 1; if (AKIS[konum].id === 'onay' && f > GIT * .7 && f < VURUS - 1.1) bekleyen = true;
      });
    }
    bantKay -= hiz * dt / 1.9; dunya.bant.offset.x = bantKay % 1;
    kemerler.forEach((q) => { const e = etk[q.id] || 0, uyar = e && (rehberDurum ? e === 1 && rehberDurum.dur > .15 && rehberDurum.dur < 2.4 : (a + q.id.charCodeAt(4)) % 3 === 0 && f < VURUS - 1.6);
      const y = donusYay[q.id]; if (y) { const u = y.material.uniforms.guc; u.value += ((uyar ? 1 : 0) - u.value) * Math.min(1, dt * 6); y.visible = u.value > .02; } q.isik.material.color.set(uyar ? RENK.turuncu : RENK.neon); q.tr.material.color.set(uyar ? RENK.turuncu : RENK.neon); q.tr.material.opacity += ((e ? .18 + .16 * Math.sin(saat * 7) : 0) - q.tr.material.opacity) * Math.min(1, dt * 8); if (e) etk.denetci = 1; });
    if (odalar.onay) odalar.onay.bekliyor = bekleyen; if (engel) { const h = bekleyen || !(etk.onay || rehberDurum && rehberDurum.i > 10) ? 0 : 1; engel.a += (h - engel.a) * Math.min(1, dt * 6); engel.kol.rotation.x = -engel.a * 1.3; }
    return etk;
  }
  function yerKoy(k, s, don, olc) { const [x, z] = yolda(yol, s); k.g.position.set(x, .93 + (don ? Math.sin(don * Math.PI) * .55 : 0), z); k.g.rotation.y = (don ? yum(don) * Math.PI * 2 : 0) + (dar ? .5 : .32); k.g.scale.setScalar(Math.max(.001, olc) * kartOlcek); }
  /* Not: Tugay'dan Müdür'e, oradan çalışana uçar */
  function ucanYap() {
    const g = new T.Group(), y = new T.BufferGeometry(), p = [[0, 0, 1.15], [-.8, .22, -.85], [0, 0, -.7], [0, 0, 1.15], [0, 0, -.7], [.8, .22, -.85], [0, 0, 1.15], [0, -.42, -.7], [0, 0, -.7]];
    y.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); y.computeVertexNormals(); const m = new T.Mesh(y, new T.MeshBasicMaterial({ color: RENK.neon, side: T.DoubleSide })); const ic = new T.Mesh(y, new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide })); ic.scale.set(.72, 1, .72); ic.position.y = .05; g.add(m, ic); temizlenecek.push(y, m.material, ic.material);
    const iz = []; for (let i = 0; i < 12; i++) { const k = new T.Mesh(sekil('izk', () => new T.SphereGeometry(.16, 10, 8)), m.material); k.visible = false; dunya.add(k); iz.push(k); }
    g.visible = false; g.scale.setScalar(1.25); dunya.add(g); return { g, iz, t: -1 };
  }
  function ucanOyna(dt) {
    const u = ucan; if (!u || u.t < 0) return; u.t += dt; const q = yum(u.t / u.sure), p = u.egri.getPoint(q), n = u.egri.getPoint(Math.min(1, q + .02)); u.g.position.copy(p); if (n.distanceTo(p) > .001) u.g.lookAt(n); u.g.visible = true;
    u.iz.forEach((k, i) => { const z = q - (i + 1) * .03; k.visible = z > 0; if (k.visible) { k.position.copy(u.egri.getPoint(z)); k.scale.setScalar(1 - i / 12); } });
    if (u.t > u.sure) { vurgu(u.hedef); u.t = -1; u.g.visible = false; u.iz.forEach((k) => { k.visible = false; }); const c = u.coz; u.coz = null; c && c(); }
  }
  let vurgular = {}; const vurgu = (id) => { vurgular[id] = 1; const e = etiketler[id]; if (e) { e.b.classList.remove('geldi'); void e.b.offsetWidth; e.b.classList.add('geldi'); } };
  function robotOyna(r, rb, a) {
    const t = saat + rb.faz; if (rb.hayalet) { rb.g.position.y = r.taban + Math.sin(t * .8) * .04; return; }
    const zp = vurgular[r.id] || 0; rb.g.position.y = r.taban + .04 + Math.sin(t * 1.6) * .045 + Math.sin((1 - zp) * Math.PI * 2) * Math.sin(zp * Math.PI) * .5; rb.kafa.rotation.y = Math.sin(t * .55) * .38 * (1 - a * .5) + (a ? Math.sin(t * 1.4) * .12 : 0); rb.kafa.rotation.x = a * .16 + Math.sin(t * .9) * .03;
    const kr = (t % 4.3) < .13 ? .12 : 1; rb.goz.scale.y = kr; const h = 7 + 5 * a, g = .06 + .2 * a; rb.kol[0].rotation.x = -1.12 + Math.sin(t * h) * g; rb.kol[1].rotation.x = -1.12 + Math.sin(t * h + 2.1) * g;
    rb.anten.material.color.set(r.bekliyor ? RENK.turuncu : a > .5 ? RENK.neon : '#99a9cf');
  }
  function kare(dt) {
    saat += dt; zaman.value = saat; const etk = kartOyna(dt); ucanOyna(dt); for (const k in vurgular) vurgular[k] = Math.max(0, vurgular[k] - dt / .9);
    if (giris < 1) { giris = Math.min(1, giris + dt / 2.1); cizer.shadowMap.needsUpdate = true; }
    const l = Object.values(odalar); l.forEach((r, i) => {
      r.hedefEtkin = r.id === 'mudur' ? .6 : etk[r.id] || 0; r.etkin += (r.hedefEtkin - (r.etkin || 0)) * Math.min(1, dt * 5); if (isNaN(r.etkin)) r.etkin = 0;
      const y0 = r.yuk; r.yuk += ((r.id === secili ? .55 : r.id === uzeri ? .25 : 0) - r.yuk) * Math.min(1, dt * 9); if (Math.abs(r.yuk - y0) > .002) { cizer.shadowMap.needsUpdate = true; kam.kirli = true; }
      const gk = giris < 1 ? geri((giris * 1.7 - (r.x - r.z + 60) / 120 * .9)) : 1; r.g.position.y = (r.y || 0) + r.yuk; r.g.scale.set(1, Math.max(.001, gk), 1);
      if (r.robotlar) r.robotlar.forEach((q) => robotOyna(r, q, r.etkin)); r.anim.forEach((f) => f(saat, r.etkin)); if (r.lamba && r.e.durum !== 'elle') r.lamba.material.color.set(r.id === 'onay' && r.bekliyor ? RENK.neon : r.etkin > .4 || r.id === secili ? RENK.neon : '#bac5de');
      if (r.halka) { const h = r.id === secili ? 1 : r.id === uzeri ? .55 : 0, m = r.halka.material; m.opacity += (h - m.opacity) * Math.min(1, dt * 8); r.halka.visible = m.opacity > .02; }
    });
    Object.values(dolaplar).forEach((d) => { const y0 = d.yuk, h = secili === d.id ? .5 : markaSec === d.m.id ? .45 : uzeri === d.id ? .25 : 0; d.yuk += (h - d.yuk) * Math.min(1, dt * 9); if (Math.abs(d.yuk - y0) > .002) { cizer.shadowMap.needsUpdate = true; kam.kirli = true; } const gk = giris < 1 ? geri(giris * 2 - d.z / 60) : 1; d.g.position.y = d.yuk; d.g.scale.set(1, Math.max(.001, gk), 1); });
    if (ledler) { ledler.lm.visible = giris >= 1; if (saat - sonLed > .14) { sonLed = saat; for (let i = 0; i < 16; i++) { const q = Math.floor(Math.random() * ledler.lm.count), m = ledler.lr[q]; const sn = markaSec && m !== markaSec; ledler.lm.setColorAt(q, C.set(Math.random() < .3 || sn ? '#1f2c4a' : Math.random() < .12 ? '#ffffff' : RENK.neon)); } ledler.lm.instanceColor.needsUpdate = true; } }
    // Ekranları sırayla tazele
    const ek = l.filter((r) => r.ekran); for (let i = 0; i < (kam.o > 24 ? 3 : 2); i++) { ekrSira = (ekrSira + 1) % (ek.length + 3); if (ekrSira < ek.length) { const r = ek[ekrSira]; ekranCiz(r); } else if (ekrSira === ek.length) mudurEkran(); else telefonCiz(); } if (secili && odalar[secili] && odalar[secili].ekran) ekranCiz(odalar[secili]);
    // Kamera
    const k = 1 - Math.exp(-dt * 6.5), dx = kam.hx - kam.x, dz = kam.hz - kam.z, d0 = kam.ho - kam.o; if (Math.abs(dx) + Math.abs(dz) > .002 || Math.abs(d0) > .002) { kam.x += dx * k; kam.z += dz * k; kam.o += d0 * k; kam.kirli = true; } if (kam.kirli) { kameraYaz(); kam.kirli = false; }
    cizer.render(sahne, kamera);
  }
  let yavas = 0, dpr = 1;
  function dongu(an) {
    if (!calisiyor) return; requestAnimationFrame(dongu); const g = Math.min(.05, (an - sonAn) / 1000 || .016); if (azHareket && !uyanik) { sonAn = an; return; } sonAn = an; kare(azHareket ? 0 : g); if (azHareket && Math.abs(kam.ho - kam.o) < .01 && Math.abs(kam.hx - kam.x) < .01) uyanik = Math.max(0, uyanik - 1);
    if (g > .034) yavas++; else yavas = Math.max(0, yavas - .5); if (yavas > 50 && dpr > 1) { dpr = Math.max(1, dpr - .4); yavas = 0; cizer.setPixelRatio(dpr); cizer.setSize(en, boy, false); }
  }
  let uyanik = 40; const uyan = () => { uyanik = 40; };

  /* ---------- Dokunma ---------- */
  const isn = T ? new T.Raycaster() : null, fr = T ? new T.Vector2() : null, kt = T ? new T.Box3() : null, vr = T ? new T.Vector3() : null;
  function vur(px, py) { fr.set(px / en * 2 - 1, 1 - py / boy * 2); isn.setFromCamera(fr, kamera); let e = null, m = 1e9; for (const r of [...Object.values(odalar), ...Object.values(dolaplar)]) { const h = r.m ? DOLAP.h + .6 : r.h || (r.plan ? 2.6 : 3.2); kt.min.set(r.x - r.w / 2, r.y - (r.id === 'mudur' || r.id === 'tugay' ? .7 : 0), r.z - r.d / 2); kt.max.set(r.x + r.w / 2, r.y + h, r.z + r.d / 2); const p = isn.ray.intersectBox(kt, vr); if (p) { const d = p.distanceTo(isn.ray.origin); if (d < m) { m = d; e = r.id; } } } return e; }
  function uzeriYap(id) { if (uzeri === id) return; if (uzeri && etiketler[uzeri]) etiketler[uzeri].b.classList.remove('uz'); uzeri = id; if (id && etiketler[id]) etiketler[id].b.classList.add('uz'); kap.style.cursor = id ? 'pointer' : 'grab'; uyan(); }
  function dokunma() {
    const pr = new Map(); let bas = null, sonMes = 0, tasindi = false;
    const yer = (e) => { const r = kap.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const kaydir = (dx, dy) => { const [u, v] = uv(kam.hx, 0, kam.hz), [x, z] = xz(u - dx / kam.ho, v - dy / kam.ho); kam.hx = x; kam.hz = z; siniraCek(); kam.x += (kam.hx - kam.x) * .75; kam.z += (kam.hz - kam.z) * .75; kam.kirli = true; uyan(); };
    kap.addEventListener('pointerdown', (e) => { if (e.button > 1 || (e.target.closest && e.target.closest('.alt,.yakin'))) return; /* düğmeye basmak arkasındaki kutuyu açmasın */ pr.set(e.pointerId, yer(e)); bas = yer(e); tasindi = pr.size > 1; if (pr.size === 2) { const [a, b] = [...pr.values()]; sonMes = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    window.addEventListener('pointermove', (e) => { const q = pr.get(e.pointerId); if (!q) { if (e.pointerType === 'mouse' && kap.contains(e.target)) { const h = e.target.closest && e.target.closest('.etk'); uzeriYap(h ? h.dataset.id : vur(...yer(e))); } return; } const p = yer(e); if (!tasindi && Math.hypot(p[0] - bas[0], p[1] - bas[1]) > 7) { tasindi = true; try { kap.setPointerCapture(e.pointerId); } catch (_) {} kap.classList.add('tut'); }
      if (pr.size === 2) { pr.set(e.pointerId, p); const [a, b] = [...pr.values()], m = Math.hypot(a[0] - b[0], a[1] - b[1]); if (sonMes) yaklasNokta(m / sonMes, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, true); sonMes = m; kaydir((p[0] - q[0]) / 2, (p[1] - q[1]) / 2); } else { pr.set(e.pointerId, p); if (tasindi) kaydir(p[0] - q[0], p[1] - q[1]); } });
    const birak = (e) => { if (!pr.has(e.pointerId)) return; pr.delete(e.pointerId); sonMes = 0; kap.classList.remove('tut'); if (!tasindi && e.type === 'pointerup') { const h = e.target.closest && e.target.closest('.etk'), id = h ? h.dataset.id : vur(...yer(e)); olay.sec && olay.sec(id); } if (!pr.size && tasindi) olay.tasindi && olay.tasindi(); };
    window.addEventListener('pointerup', birak); window.addEventListener('pointercancel', birak);
    kap.addEventListener('pointerleave', () => uzeriYap(null));
    kap.addEventListener('wheel', (e) => { e.preventDefault(); const p = yer(e); if (e.ctrlKey || e.metaKey || (e.deltaMode === 0 && Math.abs(e.deltaY) >= 100 && !e.deltaX)) yaklasNokta(Math.exp(-kis(-60, e.deltaY, 60) * .009), p[0], p[1]); else kaydir(-e.deltaX, -e.deltaY); olay.tasindi && olay.tasindi(); }, { passive: false });
    kap.addEventListener('dblclick', (e) => { const p = yer(e); yaklasNokta(1.6, p[0], p[1]); });
  }
  function yaklasNokta(k, px, py, an) { const o = kis(sigO * .8, kam.ho * k, 64), [cx, cy] = merkez(), [u, v] = uv(kam.hx, 0, kam.hz), nu = u + (px - cx) / kam.ho - (px - cx) / o, nv = v + (py - cy) / kam.ho - (py - cy) / o, [x, z] = xz(nu, nv); kam.hx = x; kam.hz = z; kam.ho = o; siniraCek(); if (an) { kam.x = kam.hx; kam.z = kam.hz; kam.o = o; } kam.kirli = true; uyan(); }

  /* ---------- Dışarıya açılanlar ---------- */
  function secimUygula() { Object.entries(etiketler).forEach(([id, e]) => e.b.classList.toggle('sec', id === secili)); etiketKap.classList.toggle('odakta', !!secili); Object.values(dolaplar).forEach(dolapCiz); baglariKur(); uyan(); }
  function markaUygula() { izler.forEach((q) => { q.mt.uniforms.guc.value = !markaSec || q.m === markaSec ? 1 : .16; }); kartlar.forEach((k) => { k.a = ''; }); Object.values(etiketler).forEach((e) => { const d = e.b.dataset.id; if (d.startsWith('d-')) e.b.classList.toggle('msec', d === 'd-' + markaSec); }); baglariKur(); uyan(); }
  function boyut() {
    const w = kap.clientWidth, h = kap.clientHeight; if (!w || !h) return; const yd = w / h < .95; const deg = yd !== dar || !dunya; const yaz = () => { en = w; boy = h; }; if (gez && !deg) yerinde(yaz); else yaz(); dar = yd; cizer.setSize(en, boy, false); tuval.style.width = en + 'px'; tuval.style.height = boy + 'px'; if (deg) { insa(); sigdir(true); if (secili) (gez ? goster : odak)(secili, true); } else { hesapSigdir(); } kam.kirli = true; uyan();
  }
  return {
    kur(o) {
      kap = o.kap; tuval = o.tuval; etiketKap = o.etiketler; olay = o.olay || {}; elle = !!o.elle; azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches; if (azHareket || elle) giris = 1; imgeler = o.imgeler || {}; canli = o.canli || canli;
      if (!T) return false; try { cizer = new T.WebGLRenderer({ canvas: tuval, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
      dpr = Math.min(window.devicePixelRatio || 1, 2); cizer.setPixelRatio(dpr); cizer.setClearColor(0xffffff, 0); cizer.shadowMap.enabled = true; cizer.shadowMap.type = T.PCFSoftShadowMap; cizer.shadowMap.autoUpdate = false;
      sahne = new T.Scene(); kamera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 700); sahne.add(new T.HemisphereLight('#ffffff', '#cfd5e2', 2.28)); const g = new T.DirectionalLight('#ffffff', 1.02); g.position.set(-18, 78, 58); g.target.position.set(22, 0, 16); g.castShadow = true; g.shadow.mapSize.set(2048, 2048); const s = g.shadow.camera; s.left = -78; s.right = 78; s.top = 78; s.bottom = -78; s.near = 1; s.far = 260; g.shadow.radius = 5; g.shadow.bias = -.0006; g.shadow.normalBias = .06; sahne.add(g, g.target);
      bos = Object.assign(bos, o.bosluk || {}); boyut(); dokunma(); if (!elle) { calisiyor = true; requestAnimationFrame(dongu); document.addEventListener('visibilitychange', () => { const a = !document.hidden; if (a && !calisiyor) { calisiyor = true; sonAn = performance.now(); requestAnimationFrame(dongu); } else if (!a) calisiyor = false; }); } return true;
    },
    durdur(d) { if (elle) return; if (d) calisiyor = false; else if (!calisiyor) { calisiyor = true; sonAn = performance.now(); requestAnimationFrame(dongu); } },
    sec(id, o = {}) { secili = id && (odalar[id] || dolaplar[id.slice(2)]) ? id : null; secimUygula(); if (o.odak === false) return; if (gez) { if (secili) goster(secili, o.an); } else if (secili) odak(secili, o.an); else sigdir(o.an); },
    marka(m) { markaSec = m; markaUygula(); Object.values(dolaplar).forEach(dolapCiz); },
    rehber(m) { if (!m) { rehberDurum = null; return; } rehberDurum = { marka: m, i: 0, s: istasyon[0] - 2.4, dur: 0, gectim: -1 }; },
    rehberAdim(i) { if (!rehberDurum) return; const R = rehberDurum; R.dur = 0; R.i = i; const q = AKIS[i], r = odalar[q.id]; if (r) { odak(q.id); } else { const k = kemerler.find((z) => z.id === q.id); if (k) { const [u, v] = uv(k.x, 2, k.z); git(u, v, kis(sigO, sigO * 2.3, 34)); } } },
    /* Bir not kâğıdı a kutusundan b kutusuna uçar; varınca söz yerine gelir */
    ucur(a, b) {
      const yer = (id) => { const t = tepe(id); if (t) return t; const k = dolaplar[String(id).slice(2)]; return k ? [k.x, 9.4, k.z] : null; }, p = yer(a), q = yer(b); if (azHareket || !ucan || !p || !q) return Promise.resolve();
      p[1] += .9; q[1] += .9; const P = new T.Vector3(...p), Q2 = new T.Vector3(...q), O = P.clone().lerp(Q2, .5); O.y = Math.max(P.y, Q2.y) + Math.min(9, 2 + P.distanceTo(Q2) * .18);
      return new Promise((r) => { if (ucan.coz) ucan.coz(); Object.assign(ucan, { egri: new T.QuadraticBezierCurve3(P, O, Q2), sure: 1.1 + P.distanceTo(Q2) * .018, hedef: b, t: 0, coz: r }); uyan(); });
    },
    yaklas(k) { const [cx, cy] = merkez(); yaklasNokta(k, cx, cy); }, sigdir, odak, goster, genel, boyut, gezme(g) { gez = !!g; },
    bosluk(b, tut) { if (gez && dunya) yerinde(() => Object.assign(bos, b)); else Object.assign(bos, b); if (dunya) { hesapSigdir(); if (!tut && !gez) { secili ? odak(secili) : 0; } kam.kirli = true; uyan(); } },
    durum(c) { canli = c; Object.values(dolaplar).forEach(dolapCiz); uyan(); }, notlar,
    tazele() { if (dunya) { Object.values(dolaplar).forEach(dolapCiz); insa(); } },
    kare(dt) { kare(dt); }, get dar() { return dar; }, get olcek() { return kam.o; }, get yer() { return [...uv(kam.x, 0, kam.z), kam.o]; }, ekranda(id) { const r = odalar[id] || dolaplar[id.slice(2)], [cx, cy] = merkez(), [mu, mv] = uv(kam.x, 0, kam.z), [u, v] = uv(r.x, 0, r.z); return [cx + (u - mu) * kam.o, cy + (v - mv) * kam.o]; }, bilgi() { return cizer.info.render; }
  };
  function notlar(s) { notSayisi = s || {}; for (const id in etiketler) { const n = notSayisi[id] || 0, e = etiketler[id].n; e.hidden = !n; e.textContent = n || ''; e.title = n ? n + ' not' : ''; } }
})();
