/** Yatay pil: hedef kadar hücre; 3 gün ve altında kırmızı-turuncu lamba yanar. */
export function Pil({ gun, hedef }: { gun: number; hedef: number }) {
  const n = Math.min(Math.max(hedef, 1), 14);
  const renk = gun >= hedef ? "var(--iyi)" : gun <= 3 ? "var(--kotu)" : "var(--uyari)";
  const g = 116 / n;
  return (
    <svg viewBox="0 0 150 40" role="img" aria-label={`${gun} gün hazır, hedef ${hedef}`} style={{ width: "100%", maxWidth: 220 }}>
      <rect x={1.5} y={4.5} width={122} height={31} rx={8} fill="var(--zemin)" stroke="var(--cizgi)" strokeWidth={2} />
      <rect x={125} y={13} width={6} height={14} rx={2.5} fill="var(--cizgi)" />
      {Array.from({ length: n }, (_, i) => (
        <rect key={i} x={7 + i * g} y={10} width={g - 2.8} height={20} rx={3.5}
          fill={i < Math.min(gun, n) ? renk : "transparent"} stroke={i < Math.min(gun, n) ? "none" : "var(--cizgi)"} strokeWidth={1} />
      ))}
      {gun <= 3 && (<><circle cx={142} cy={20} r={7} fill="var(--kotu)" opacity={0.25} className="lamba" /><circle cx={142} cy={20} r={4} fill="var(--kotu)" className="lamba" /></>)}
    </svg>
  );
}
