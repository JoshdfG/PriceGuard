export default function Ring({ lit, label, sub }: { lit: number; label: string; sub: string }) {
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={`${label} ${sub}`}>
      {Array.from({ length: 48 }, (_, i) => (
        <line key={i} x1="50" y1="3" x2="50" y2="12" strokeWidth="1.6" transform={`rotate(${i * 7.5} 50 50)`} stroke={i < lit ? "#d4e157" : "#2c2f22"} />
      ))}
      <text x="50" y="52" textAnchor="middle" fill="#f2f3ea" fontSize="16">{label}</text>
      <text x="50" y="65" textAnchor="middle" fill="#a6a99a" fontSize="6">{sub}</text>
    </svg>
  );
}
