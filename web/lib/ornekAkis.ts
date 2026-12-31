// Tanıtımda ve ilk ekranda oynayan akış: Olur'un kendi hesapları için gerçekten yapılmış videolar ve üretimde olanlar.
import type { Adim } from "./adimTipleri";
import type { BantKarti } from "./bantYolu";

const a = (asama: number, tur: Adim["tur"], metin: string): Adim => ({ asama, tur, metin });
const SESLI = a(3, "ekleme", "Soruyu ve cevabı iki ayrı ses okudu."), SESSIZ = a(3, "karar", "Seslendirme yok. Müzik ve kayıtlı “Olur.” sesi yeter.");
const DENETIM = a(4, "kontrol", "Kareler, yazılar ve ses baştan sona denetlendi."), YAYIN = a(6, "karar", "Olur verildi, takvime girdi.");

const VIDEOLAR: [dosya: string, ad: string, adimlar: Adim[]][] = [
  ["her-gun", "Her gün video olur mu?", [a(1, "karar", "Dert seçildi: her güne video yetiştirmek."), a(2, "karar", "Sahne: duvar takvimi, yaprak yaprak."), SESLI, a(4, "ekleme", "Takvim, ses ve yazılar 14 saniyede birleşti."), DENETIM, a(5, "duzeltme", "Animasyon sesleri yüksek bulundu, kısıldı."), a(5, "duzeltme", "Yazı tipi değişti, video yeniden çekildi."), YAYIN]],
  ["ben-uyurken", "Ben uyurken olur mu?", [a(1, "karar", "Dert seçildi: işin gece de yürümesi."), a(2, "karar", "Sahne: gece bir apartman, sonra sabah."), SESLI, a(4, "ekleme", "Pencereler, ses ve yazılar birleşti."), DENETIM, a(5, "karar", "İlk hâli olur aldı."), YAYIN]],
  ["tek-imza", "Tek imzayla olur mu?", [a(1, "karar", "Dert seçildi: bitmeyen yapılacaklar listesi."), a(2, "karar", "Sahne: uzayan kâğıt liste, sonunda bir imza."), SESLI, a(4, "ekleme", "İmzanın yerine Olur’un el yazısı kondu."), DENETIM, a(5, "duzeltme", "Yazı tipi beğenilmedi, iki kez değişti."), a(5, "duzeltme", "Efektler kısıldı."), YAYIN]],
  ["kestirme", "Kestirmeden olur mu?", [a(1, "karar", "Dert seçildi: bir videonun uzun yolu."), a(2, "karar", "Sahne: dolambaçlı yol ile düz yol yan yana."), SESSIZ, a(4, "ekleme", "İki yol, yazılar ve müzik birleşti."), DENETIM, a(5, "karar", "İlk hâli olur aldı."), YAYIN]],
  ["yarina", "Yarına olur mu?", [a(1, "karar", "Dert seçildi: reklam lazım, vakit yok."), a(2, "karar", "Sahne: tek tek gelen mesajlar."), SESLI, a(4, "ekleme", "Mesajlar seslerle aynı anda belirdi."), DENETIM, a(5, "duzeltme", "Sessiz hâli geri çevrildi, sesli hâline dönüldü."), a(5, "duzeltme", "İmza hışırtısı çıkarıldı."), YAYIN]],
  ["sayfa-dolu", "Sayfam hep dolu olur mu?", [a(1, "karar", "Dert seçildi: boş kalan sayfa."), a(2, "karar", "Sahne: tek tek dolan dokuz video karesi."), SESSIZ, a(4, "ekleme", "Kareler, yazılar ve müzik birleşti."), DENETIM, a(5, "karar", "İlk hâli olur aldı."), YAYIN]],
  ["cekim-yapmadan", "Çekim yapmadan olur mu?", [a(1, "karar", "Dert seçildi: kamera karşısına geçmek."), a(2, "karar", "Sahne: çevresine ekipman yığılan bir karakter."), SESLI, a(4, "ekleme", "Karakter, ses ve yazılar birleşti."), DENETIM, a(5, "karar", "Önce geri çevrildi, sonra olur aldı."), YAYIN]],
];
/** Yedi video, her an biri girişte, altısı duraklarda. */
export const ORNEK_KART: BantKarti[] = VIDEOLAR.map(([dosya, ad, adimlar], i) => ({ id: "o" + i, ad, asama: (7 - i) % 7, not: "", kapak: `/ornek/${dosya}.jpg`, adimlar }));
