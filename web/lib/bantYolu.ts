// Üretim bandının geometrisi ve kart çizimi. Sunucu ilk kareyi, tarayıcı (components/olur/Bant.tsx) sonrakileri buradan çizer.

import type { Adim } from "./adimTipleri";

export type Durak = "fikir" | "senaryo" | "ses" | "kurgu" | "olur" | "yayin";
export const DURAKLAR: readonly [Durak, string][] = [["fikir", "Fikir"], ["senaryo", "Senaryo"], ["ses", "Ses"], ["kurgu", "Kurgu"], ["olur", "Olur"], ["yayin", "Yayın"]];
/** Banttaki bir video. `asama`: kaçıncı durakta, 1 (Fikir) ile 6 (Yayın) arası. */
export type BantKarti = { id: string; ad: string; asama: number; not: string; kapak: string | null; adimlar?: Adim[] };

const S = 40, CS = Math.cos(Math.PI / 6) * S, YUK = .34, KW = .8, KH = KW * 160 / 90, R = .95;
const iso = (x: number, y: number, z = 0) => [(x - y) * CS, ((x + y) * .5 - z) * S] as const;
const n = (x: number) => x.toFixed(2);

// Yol: düz, köşe, düz, köşe, düz. s, yolun başından uzaklıktır.
const YAY = R * Math.PI / 2, S1 = 7.35 - .55, S2 = S1 + YAY, S3 = S2 + 4.7, S4 = S3 + YAY;
const x3 = (x: number) => S4 + x - 9.25;
export const SON = x3(15.9);
const KAPI = x3(12.05);
/** Kartın her durakta durduğu yer; 0 girişten önce, 7 çıkış. */
export const DURUS = [0, 1.75, 5.15, S2 + 2.55, S2 + 4.25, x3(11.15), x3(14.2), SON];

/** Yolun s noktası ve bandın oradaki yönü (0: x boyunca, 90°: y boyunca). */
function nokta(s: number): [x: number, y: number, yon: number] {
  if (s <= S1) return [.55 + s, .7, 0];
  if (s <= S2) { const a = (s - S1) / R; return [7.35 + R * Math.sin(a), 1.65 - R * Math.cos(a), a]; }
  if (s <= S3) return [8.3, 1.65 + s - S2, Math.PI / 2];
  if (s <= S4) { const a = (s - S3) / R; return [9.25 - R * Math.cos(a), 6.35 + R * Math.sin(a), Math.PI / 2 - a]; }
  return [9.25 + s - S4, 7.3, 0];
}

const ARA = .45, ADET = Math.floor((SON + .55) / ARA);
/** Bant çizgileri; `kay` bandın ilerlediği uzunluktur. */
export function cizgiler(kay: number) {
  let d = "";
  for (let i = 0; i < ADET; i++) {
    const [x, y, a] = nokta(i * ARA + (kay % ARA) - .2), nx = -Math.sin(a) * .57, ny = Math.cos(a) * .57;
    const p = iso(x + nx, y + ny, YUK), q = iso(x - nx, y - ny, YUK);
    d += `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
  }
  return d;
}

/** Bandın üstünde dik duran kartın yeri: kart yüzü, gölgesi, görünürlüğü ve olur kapısını geçip geçmediği. */
export function kartYeri(s: number, zipla = 0) {
  const [x, y, a] = nokta(s), g = KW / 2, ux = Math.sin(a), uy = -Math.cos(a), z = YUK + zipla;
  const o = iso(x - ux * g, y - uy * g, z + KH), e = iso(ux, uy), p = iso(x - ux * g, y - uy * g, YUK), q = iso(x + ux * g, y + uy * g, YUK);
  return {
    yuz: `matrix(${(e[0] * KW / 90).toFixed(4)} ${(e[1] * KW / 90).toFixed(4)} 0 ${(S * KH / 160).toFixed(4)} ${n(o[0])} ${n(o[1])})`,
    golge: `${n(p[0] + 5)},${n(p[1] + 3)} ${n(q[0] + 5)},${n(q[1] + 3)} ${n(q[0])},${n(q[1])} ${n(p[0])},${n(p[1])}`,
    gorunur: Math.max(0, Math.min(1, s / .7, (SON - s) / .7)), onde: s > KAPI,
  };
}

const kacis = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cubuk = (l: number[], y: number, renk: string) => l.map((w, i) => `<rect x="14" y="${y + i * 15}" width="${w}" height="7" rx="3.5" fill="${renk}" style="--i:${i}"/>`).join("");
const MANZARA = '<rect width="90" height="160" fill="#f7dcae"/><circle cx="60" cy="52" r="15" fill="#ffb000"/><path d="M0 104 Q22 74 46 98 T90 88 V160 H0Z" fill="#3a6ff7"/><path d="M0 128 Q30 100 58 124 T90 118 V160 H0Z" fill="#14213d"/>';
const isaret = (tur: string, renk: string, ic: string) => `<g class="k-is k-${tur}"><circle cx="20" cy="22" r="15" fill="${renk}" stroke="#fff" stroke-width="3"/><g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">${ic}</g></g>`;
/** Adım oynarken kartta görünen işaret: karar, ekleme, kontrol, düzeltme. Kontrolde kartın üstünden bir çizgi de geçer. */
const ISARETLER = isaret("karar", "#3a6ff7", '<path d="M13.5 22.5l4.5 4.5 8.5-9.5"/>') + isaret("ekleme", "#14213d", '<path d="M20 14.5v15M12.5 22h15"/>')
  + isaret("kontrol", "#0f8f83", '<circle cx="18.5" cy="20.5" r="5.5"/><path d="M23 25l4 4"/>') + isaret("duzeltme", "#f0560f", '<path d="M13.5 28.5l1.5-5.5 9-9 4 4-9 9z"/>');
/** Kartın yüzü (90x160). Hangi parçanın göründüğünü üstündeki data-asama belirler (globals.css, "bant hareketi"). */
export function kartYuzu(kapak: string | null) {
  return `<g clip-path="url(#obc)"><rect width="90" height="160" fill="#fff"/>`
    + `<g class="k-fikir"><circle cx="45" cy="66" r="21" fill="#ffb000"/><rect x="37" y="91" width="16" height="6" rx="3" fill="#14213d"/><rect x="40" y="100" width="10" height="5" rx="2.5" fill="#14213d"/><path d="M38 66l5 6 9-11" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g>`
    + `<g class="k-senaryo">${cubuk([44], 20, "#3a6ff7")}${cubuk([62, 54, 60, 38], 38, "#c4d3fb")}</g>`
    + `<g class="k-ses">${[14, 30, 46, 26, 40, 20, 32].map((h, i) => `<rect x="${13 + i * 9.7}" y="${126 - h / 2}" width="5.6" height="${h}" rx="2.8" fill="#14b8a6" style="--i:${i}"/>`).join("")}</g>`
    + `<g class="k-film">${kapak ? `<image href="${kacis(kapak)}" width="90" height="160" preserveAspectRatio="xMidYMid slice"/>` : MANZARA}<circle cx="45" cy="80" r="17" fill="#fff"/><path d="M40 71l14 9-14 9z" fill="#14213d"/></g><rect class="k-tara" width="90" height="5" fill="#14b8a6"/></g>`
    + `<rect class="k-cerceve" width="90" height="160" rx="16" fill="none" vector-effect="non-scaling-stroke"/>`
    + `<g class="k-tik"><circle cx="70" cy="22" r="15" fill="#f0560f" stroke="#fff" stroke-width="3"/><path d="M63 22l5 5.5 9-10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>` + ISARETLER;
}
export function kartCiz(k: Pick<BantKarti, "asama" | "kapak">, s: number, sira: number) {
  const y = kartYeri(s);
  return `<g class="ob-kart" data-kart="${sira}" data-asama="${k.asama}" opacity="${n(y.gorunur)}"><polygon points="${y.golge}" fill="#14213d" opacity=".13"/><g transform="${y.yuz}">${kartYuzu(k.kapak)}</g></g>`;
}
