// Original illustrations of Maharashtrian festive dress: a Paithani silk border (peacock and lotus in zari),
// a woman in a nine-yard Nauvari saree and a man in a Kolhapuri pheta. Decorative only.
import { useId } from "react";

const ZARI = "#d9a92b";
const ZARI_LIGHT = "#f5d77a";
const RANI = "#b3125c";
const PAITHANI = "#4e1440";
const POPATI = "#2f8a55";
const PEACOCK = "#0f6b78";
const SKIN = "#b0743f";
const SKIN_DARK = "#8d5a2e";
const HAIR = "#1d1310";
const LINE = "#3b1d14";

const BASES = { purple: PAITHANI, rani: RANI, green: "#1f5e3a", maroon: "#6a1724" } as const;

/** Woven Paithani border: zari peacocks and lotuses between gold kadi lines. Tiles to any width. */
export function PaithaniBorder({ className = "", variant = "purple", height = 44 }: { className?: string; variant?: keyof typeof BASES; height?: number }) {
  const id = useId().replace(/:/g, "");
  const base = BASES[variant];
  return (
    <svg className={`block w-full ${className}`} height={height} aria-hidden="true" role="presentation" preserveAspectRatio="none">
      <defs>
        <pattern id={`pb-${id}`} width="104" height="48" patternUnits="userSpaceOnUse" patternTransform={`scale(${height / 48})`}>
          <rect width="104" height="48" fill={base} />
          {/* kadi: woven gold lines with tiny diamonds */}
          <rect y="2" width="104" height="2" fill={ZARI} />
          <rect y="44" width="104" height="2" fill={ZARI} />
          {[6, 19, 32, 45, 58, 71, 84, 97].map((x) => (
            <g key={x} fill={ZARI_LIGHT}>
              <path d={`M${x} 5.5 l2 2 l-2 2 l-2 -2z`} />
              <path d={`M${x} 38.5 l2 2 l-2 2 l-2 -2z`} />
            </g>
          ))}
          {/* mor: the Paithani peacock */}
          <g transform="translate(6 2)">
            <path d="M30 36 C 6 38, 2 14, 13 8 C 17 19, 23 27, 30 36z" fill={ZARI} />
            <circle cx="10" cy="17" r="2.2" fill={PEACOCK} /><circle cx="12" cy="26" r="2.2" fill={PEACOCK} /><circle cx="19" cy="32" r="2.2" fill={PEACOCK} />
            <path d="M27 36 C 22 29, 25 21, 33 21 C 39 21, 41 29, 35 36z" fill={POPATI} stroke={ZARI_LIGHT} strokeWidth="1" />
            <path d="M33 22 C 33 16, 35 12, 39 10" fill="none" stroke={POPATI} strokeWidth="3" strokeLinecap="round" />
            <circle cx="39.5" cy="9.5" r="2.6" fill={POPATI} />
            <path d="M41.5 9.5 L45 10.5" stroke={ZARI_LIGHT} strokeWidth="1.4" />
            <path d="M38 7 L36 3 M39.5 6.5 L39.5 2.5 M41 7 L43 3" stroke={ZARI_LIGHT} strokeWidth="0.9" />
            <path d="M30 36 L29 41 M34 36 L35 41" stroke={ZARI} strokeWidth="1.2" />
          </g>
          {/* kamal: lotus */}
          <g transform="translate(76 0)">
            <path d="M0 38 C -12 38, -16 28, -14 22 C -6 26, -2 32, 0 38z" fill={RANI} stroke={ZARI} strokeWidth="1" />
            <path d="M0 38 C 12 38, 16 28, 14 22 C 6 26, 2 32, 0 38z" fill={RANI} stroke={ZARI} strokeWidth="1" />
            <path d="M0 38 C -8 32, -8 20, 0 11 C 8 20, 8 32, 0 38z" fill="#d9387f" stroke={ZARI} strokeWidth="1" />
            <path d="M-12 39 H12" stroke={ZARI} strokeWidth="1.5" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#pb-${id})`} />
    </svg>
  );
}

/** A single zari peacock, for headings and empty states. */
export function PeacockMotif({ className = "", size = 64 }: { className?: string; size?: number }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" role="presentation">
      <path d="M30 40 C 4 42, 0 14, 12 6 C 16 19, 23 29, 30 40z" fill={ZARI} />
      <circle cx="9" cy="16" r="2.6" fill={PEACOCK} /><circle cx="11" cy="27" r="2.6" fill={PEACOCK} /><circle cx="19" cy="35" r="2.6" fill={PEACOCK} />
      <path d="M27 40 C 21 32, 24 23, 33 23 C 40 23, 42 32, 36 40z" fill={POPATI} stroke={ZARI} strokeWidth="1.2" />
      <path d="M33 24 C 33 17, 35 13, 40 10" fill="none" stroke={POPATI} strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="40.5" cy="9.5" r="3" fill={POPATI} />
      <path d="M43 9.6 L47 10.8" stroke={ZARI} strokeWidth="1.6" />
      <path d="M38.5 6.5 L36.5 2 M40.5 6 L40.5 1.5 M42.5 6.5 L44.5 2" stroke={ZARI} strokeWidth="1" />
    </svg>
  );
}

/** A woman in a nine-yard Nauvari saree with a Paithani pallu, nath, chandrakor and gajra, greeting with namaskar. */
export function NauvariFigure({ className = "" }: { className?: string }) {
  const gajra = Array.from({ length: 9 }, (_, i) => {
    const a = (-150 + i * 30) * (Math.PI / 180);
    return [133 + 19 * Math.cos(a), 44 + 19 * Math.sin(a)];
  });
  return (
    <svg className={className} viewBox="0 0 220 380" aria-hidden="true" role="presentation">
      {/* ambada (bun) with gajra */}
      <circle cx="133" cy="44" r="16" fill={HAIR} />
      {gajra.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.2" fill="#fffdf5" stroke="#e8e0c8" strokeWidth=".6" />)}
      {/* nauvari: draped like a dhoti, kashta tucked at the back, legs free */}
      <path d="M68 146 Q110 160 152 146 L164 250 Q152 300 148 342 L119 342 Q114 292 110 262 Q106 292 101 342 L72 342 Q68 300 56 250z" fill={RANI} stroke={LINE} strokeWidth="1.5" />
      <path d="M110 162 L103 258 M110 162 L117 258 M110 162 L110 262" stroke="#8a0d46" strokeWidth="1.6" fill="none" />
      <path d="M62 236 Q84 228 96 250 M158 236 Q136 228 124 250" stroke="#8a0d46" strokeWidth="1.4" fill="none" />
      {/* zari border at the hem */}
      <path d="M72 326 H101 V342 H72z M119 326 H148 V342 H119z" fill={ZARI} />
      <path d="M74 334 h25 M121 334 h25" stroke={RANI} strokeWidth="2" strokeDasharray="3 3" />
      {/* kolhapuri chappals */}
      <ellipse cx="86" cy="348" rx="17" ry="6" fill="#7a4a22" />
      <ellipse cx="134" cy="348" rx="17" ry="6" fill="#7a4a22" />
      {/* kamarpatta (waist belt) */}
      <path d="M66 144 Q110 160 154 144 L154 155 Q110 171 66 155z" fill={ZARI} stroke={LINE} strokeWidth="1" />
      {[78, 94, 110, 126, 142].map((x) => <circle key={x} cx={x} cy={x === 110 ? 160 : 156} r="2.4" fill={RANI} />)}
      {/* choli (blouse) in popati green */}
      <path d="M74 104 Q110 94 146 104 L152 144 Q110 154 68 144z" fill={POPATI} stroke={LINE} strokeWidth="1.5" />
      {/* paithani pallu over the shoulder */}
      <path d="M76 100 L102 98 L156 166 L130 174z" fill={RANI} stroke={LINE} strokeWidth="1.2" />
      <path d="M80 103 L132 171 M98 100 L151 168" stroke={ZARI} strokeWidth="3" />
      <g transform="translate(112 128) rotate(52) scale(.42)" opacity=".95"><PeacockGlyph /></g>
      {/* neck and face */}
      <rect x="102" y="86" width="16" height="16" rx="4" fill={SKIN} />
      <ellipse cx="110" cy="64" rx="24" ry="28" fill={SKIN} stroke={LINE} strokeWidth="1.2" />
      <path d="M85 60 Q86 32 110 32 Q134 32 135 60 Q124 42 110 42 Q96 42 85 60z" fill={HAIR} />
      {/* chandrakor (crescent bindi) */}
      <path d="M104 48 Q110 56 116 48 Q110 52 104 48z" fill="#c8102e" />
      <circle cx="110" cy="45" r="1.4" fill="#c8102e" />
      {/* eyes, brows, smile */}
      <path d="M97 58 q5 -3 9 0 M114 58 q5 -3 9 0" stroke={HAIR} strokeWidth="1.6" fill="none" />
      <ellipse cx="101.5" cy="64" rx="2.4" ry="1.8" fill={HAIR} /><ellipse cx="118.5" cy="64" rx="2.4" ry="1.8" fill={HAIR} />
      <path d="M103 80 Q110 85 117 80" stroke="#7a1f2b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {/* nath (nose ring) with pearls */}
      <path d="M114 72 q10 1 9 11 q-6 6 -12 -1" stroke={ZARI} strokeWidth="1.6" fill="none" />
      <circle cx="122" cy="77" r="1.6" fill="#fffdf5" /><circle cx="120" cy="82" r="1.6" fill="#fffdf5" /><circle cx="116" cy="83" r="1.4" fill="#c8102e" />
      {/* ear drops and thushi necklace */}
      <circle cx="86" cy="73" r="2.6" fill={ZARI} /><circle cx="134" cy="73" r="2.6" fill={ZARI} />
      <path d="M98 98 Q110 108 122 98" stroke={ZARI} strokeWidth="4" fill="none" strokeDasharray="2.5 1.5" />
      {/* arms in namaskar, with green bangles (hirva chuda) */}
      <path d="M80 108 L72 148 L104 134 M140 108 L148 148 L116 134" stroke={SKIN} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M80 108 L72 148 L104 134 M140 108 L148 148 L116 134" stroke={SKIN_DARK} strokeWidth="1" fill="none" opacity=".5" />
      {[[93, 139], [97, 137.5], [123, 137.5], [127, 139]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="1.8" ry="6" fill={POPATI} stroke={ZARI} strokeWidth=".6" transform={`rotate(${x < 110 ? -25 : 25} ${x} ${y})`} />)}
      <path d="M104 138 Q103 118 110 108 Q117 118 116 138z" fill={SKIN} stroke={SKIN_DARK} strokeWidth="1" />
      <path d="M110 110 V137" stroke={SKIN_DARK} strokeWidth="1" />
    </svg>
  );
}

/** A man in a saffron Kolhapuri pheta with tura and shemla, white kurta and maroon bandi, greeting with namaskar. */
export function PhetaFigure({ className = "" }: { className?: string }) {
  const SAFFRON = "#e8710a";
  const SAFFRON_DARK = "#b8540a";
  const KURTA = "#fbf6ea";
  return (
    <svg className={className} viewBox="0 0 220 380" aria-hidden="true" role="presentation">
      {/* shemla: the pheta's tail, hanging behind */}
      <path d="M134 54 Q160 82 154 156 L140 156 Q146 96 126 64z" fill={SAFFRON} stroke={LINE} strokeWidth="1.2" />
      <path d="M140 146 H154 M141 151 H154" stroke={ZARI} strokeWidth="2.4" />
      {/* dhoti */}
      <path d="M70 226 L150 226 L147 342 L118 342 L110 272 L102 342 L73 342z" fill={KURTA} stroke={LINE} strokeWidth="1.4" />
      <path d="M110 230 L106 300 M110 230 L114 300 M88 236 Q92 280 84 336 M132 236 Q128 280 136 336" stroke="#d9cfb8" strokeWidth="1.5" fill="none" />
      <ellipse cx="88" cy="348" rx="17" ry="6" fill="#7a4a22" /><ellipse cx="132" cy="348" rx="17" ry="6" fill="#7a4a22" />
      {/* kurta */}
      <path d="M72 106 Q110 96 148 106 L158 234 L62 234z" fill={KURTA} stroke={LINE} strokeWidth="1.5" />
      {/* bandi (sleeveless jacket) with zari edge */}
      <path d="M76 106 L102 101 L106 214 L70 214z M144 106 L118 101 L114 214 L150 214z" fill="#7a1f2b" stroke={ZARI} strokeWidth="2" />
      {[124, 142, 160, 178, 196].map((y) => <circle key={y} cx="104" cy={y} r="2" fill={ZARI} />)}
      {/* neck and face */}
      <rect x="102" y="86" width="16" height="16" rx="4" fill={SKIN} />
      <ellipse cx="86" cy="74" rx="4" ry="6" fill={SKIN} /><ellipse cx="134" cy="74" rx="4" ry="6" fill={SKIN} />
      <ellipse cx="110" cy="72" rx="24" ry="27" fill={SKIN} stroke={LINE} strokeWidth="1.2" />
      <path d="M97 66 q5 -3 9 0 M114 66 q5 -3 9 0" stroke={HAIR} strokeWidth="2" fill="none" />
      <ellipse cx="101.5" cy="71" rx="2.4" ry="1.8" fill={HAIR} /><ellipse cx="118.5" cy="71" rx="2.4" ry="1.8" fill={HAIR} />
      {/* bhargi mishi: the Marathi moustache */}
      <path d="M96 84 Q103 79 110 83 Q117 79 124 84 Q128 82 130 78 Q126 90 116 87 Q110 89 104 87 Q94 90 90 78 Q92 82 96 84z" fill={HAIR} />
      <path d="M105 92 Q110 94 115 92" stroke="#7a1f2b" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <path d="M110 57 V63" stroke="#c8102e" strokeWidth="2.4" strokeLinecap="round" />
      {/* pheta: wound turban with zari edge */}
      <path d="M82 62 Q78 30 110 26 Q142 30 138 62 Q110 52 82 62z" fill={SAFFRON} stroke={LINE} strokeWidth="1.4" />
      <path d="M84 54 Q110 41 136 54 M86 45 Q110 33 134 45 M88 58 L128 30 M96 60 L134 36" stroke={SAFFRON_DARK} strokeWidth="1.6" fill="none" />
      <path d="M83 61 Q110 51 137 61" stroke={ZARI} strokeWidth="2.6" strokeDasharray="3 2" fill="none" />
      {/* tura: the fanned crest */}
      <path d="M92 32 L76 6 Q90 0 103 8 L101 30z" fill={SAFFRON} stroke={LINE} strokeWidth="1.2" />
      <path d="M80 9 L95 30 M88 5 L98 29 M96 6 L100 29" stroke={ZARI} strokeWidth="1.6" />
      {/* arms in namaskar */}
      <path d="M78 110 L70 150 L104 134 M142 110 L150 150 L116 134" stroke={KURTA} strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M78 110 L70 150 L104 134 M142 110 L150 150 L116 134" stroke="#d9cfb8" strokeWidth="1" fill="none" />
      <path d="M104 138 Q103 118 110 108 Q117 118 116 138z" fill={SKIN} stroke={SKIN_DARK} strokeWidth="1" />
      <path d="M110 110 V137" stroke={SKIN_DARK} strokeWidth="1" />
      <path d="M100 136 l3 4 M120 136 l-3 4" stroke={ZARI} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function PeacockGlyph() {
  return (
    <g>
      <path d="M30 40 C 4 42, 0 14, 12 6 C 16 19, 23 29, 30 40z" fill={ZARI} />
      <path d="M27 40 C 21 32, 24 23, 33 23 C 40 23, 42 32, 36 40z" fill={POPATI} />
      <path d="M33 24 C 33 17, 35 13, 40 10" fill="none" stroke={POPATI} strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="40.5" cy="9.5" r="3" fill={POPATI} />
    </g>
  );
}
