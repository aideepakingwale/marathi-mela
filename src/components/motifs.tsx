// Hand-drawn SVG motifs: toran (door garland), rangoli and a thali. Decorative only.

export function Toran({ className = "" }: { className?: string }) {
  const flowers = Array.from({ length: 24 });
  return (
    <svg className={className} viewBox="0 0 960 70" preserveAspectRatio="none" aria-hidden="true" role="presentation">
      <path d="M0 8 Q480 40 960 8" fill="none" stroke="#2f6b3a" strokeWidth="3" />
      {flowers.map((_, i) => {
        const x = 20 + i * 40;
        const y = 8 + 32 * Math.sin((Math.PI * x) / 960);
        const isLeaf = i % 2 === 1;
        return isLeaf ? (
          <path key={i} d={`M${x} ${y} q 9 22 0 44 q -9 -22 0 -44z`} fill="#2f6b3a" opacity=".9" />
        ) : (
          <g key={i}>
            <line x1={x} y1={y} x2={x} y2={y + 26} stroke="#d9600b" strokeWidth="1.5" />
            <circle cx={x} cy={y + 30} r="8" fill="#f2b705" />
            <circle cx={x} cy={y + 30} r="4.5" fill="#d9600b" />
          </g>
        );
      })}
    </svg>
  );
}

export function Rangoli({ className = "", size = 160 }: { className?: string; size?: number }) {
  const petals = Array.from({ length: 8 });
  return (
    <svg className={className} width={size} height={size} viewBox="-100 -100 200 200" aria-hidden="true" role="presentation">
      <circle r="96" fill="none" stroke="#7a1f2b" strokeWidth="2" strokeDasharray="4 6" />
      {petals.map((_, i) => (
        <g key={i} transform={`rotate(${i * 45})`}>
          <path d="M0 -88 C 22 -60 22 -38 0 -24 C -22 -38 -22 -60 0 -88z" fill="#d9600b" opacity=".85" />
          <path d="M0 -70 C 9 -55 9 -45 0 -36 C -9 -45 -9 -55 0 -70z" fill="#f2b705" />
          <circle cy="-94" r="3.5" fill="#2f6b3a" />
        </g>
      ))}
      {petals.map((_, i) => (
        <path key={`b${i}`} transform={`rotate(${i * 45 + 22.5})`} d="M0 -56 L10 -32 L0 -20 L-10 -32z" fill="#0f5f6b" opacity=".8" />
      ))}
      <circle r="20" fill="#7a1f2b" />
      <circle r="11" fill="#f2b705" />
      <circle r="4" fill="#d9600b" />
    </svg>
  );
}

export function ThaliArt({ className = "" }: { className?: string }) {
  const katoris = [
    { a: -60, c: "#f2b705" }, { a: -15, c: "#7a1f2b" }, { a: 30, c: "#2f6b3a" }, { a: 75, c: "#d9600b" }, { a: 120, c: "#fbe3cc" },
  ];
  return (
    <svg className={className} viewBox="-130 -130 260 260" aria-hidden="true" role="presentation">
      <circle r="124" fill="#c9ccd1" />
      <circle r="116" fill="#e6e8eb" />
      <circle r="104" fill="none" stroke="#c9ccd1" strokeWidth="2" />
      {katoris.map((k, i) => {
        const r = (k.a * Math.PI) / 180;
        return (
          <g key={i} transform={`translate(${78 * Math.cos(r)} ${78 * Math.sin(r)})`}>
            <circle r="24" fill="#b9bdc4" />
            <circle r="20" fill={k.c} />
          </g>
        );
      })}
      <ellipse cx="-38" cy="18" rx="34" ry="30" fill="#f6e7c8" />
      <circle cx="-38" cy="14" r="6" fill="#f2b705" />
      <path d="M-30 -60 a34 34 0 1 0 0.1 0z" fill="#d8a05a" opacity=".9" transform="translate(-30 30) scale(.6)" />
      <ellipse cx="22" cy="40" rx="26" ry="16" fill="#fff" />
    </svg>
  );
}
