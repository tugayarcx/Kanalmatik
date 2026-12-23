export const pilDurumu = (gun: number, hedef: number) => (gun >= hedef ? "iyi" : gun <= 3 ? "kotu" : "uyari");

/** Yatay pil: hedef kadar hücre; 3 gün ve altında kırmızı-turuncu lamba yanar. */
export function Pil({ gun, hedef }: { gun: number; hedef: number }) {
  const n = Math.min(Math.max(hedef, 1), 14);
  return (
    <span className={"pil " + pilDurumu(gun, hedef)} role="img" aria-label={`${gun} gün hazır, hedef ${hedef}`}>
      <span className="govde">{Array.from({ length: n }, (_, i) => <i key={i} className={i < gun ? "dolu" : ""} />)}</span>
      <span className="uc" />
    </span>
  );
}
