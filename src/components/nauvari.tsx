// The kath (kinar): the contrasting woven border of a Nauvari saree, as seen on Narayanpeth and Ilkal weaves.
// A band edged with zari, rui-phool (cotton flower) buttis woven into it, and a row of "temple" teeth
// (kotikomma) running into the body of the saree. Decorative; tiles to any width.
import { useId } from "react";

const ZARI = "#d9a92b";
const ZARI_LIGHT = "#f5d77a";

const SCHEMES = {
  /** Hirva kath on a rani body: the classic green-and-pink Nauvari */
  hirva: { kath: "#1d6b3f", accent: "#b3125c" },
  /** Rani kath on a green body */
  rani: { kath: "#b3125c", accent: "#1d6b3f" },
  /** Kali chandrakala: black with a red accent */
  kali: { kath: "#1e1416", accent: "#c8102e" },
  /** Mor-pankhi: peacock blue-green */
  morpankhi: { kath: "#0d5c63", accent: "#d9387f" },
  /** Paithani purple */
  paithani: { kath: "#4e1440", accent: "#2f8a55" },
} as const;

export type KathScheme = keyof typeof SCHEMES;

/**
 * teeth="down": the band sits on top and the temple teeth hang below it (top of a section).
 * teeth="up": the band sits at the bottom and the teeth rise above it (a hem at the bottom of a section).
 */
export function KathBorder({ scheme = "hirva", teeth = "down", height = 40, className = "" }: { scheme?: KathScheme; teeth?: "down" | "up"; height?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const { kath, accent } = SCHEMES[scheme];
  const k = height / 40;
  return (
    <svg className={`block w-full ${className}`} height={height} aria-hidden="true" role="presentation" style={teeth === "up" ? { transform: "scaleY(-1)" } : undefined}>
      <defs>
        <pattern id={`kath-${id}`} width="40" height="40" patternUnits="userSpaceOnUse" patternTransform={`scale(${k})`}>
          {/* zari edge, kath band, zari edge */}
          <rect y="0" width="40" height="2" fill={ZARI} />
          <rect y="2" width="40" height="17" fill={kath} />
          <rect y="19" width="40" height="1.5" fill={ZARI} />
          <rect y="20.5" width="40" height="1.5" fill={accent} />
          <rect y="22" width="40" height="1" fill={ZARI} />
          {/* rui-phool buttis woven into the band, alternating with small diamonds */}
          {[10, 30].map((x) => (
            <g key={x} transform={`translate(${x} 10.5)`}>
              <ellipse rx="1.6" ry="3.4" fill={ZARI_LIGHT} />
              <ellipse rx="3.4" ry="1.6" fill={ZARI_LIGHT} />
              <ellipse rx="1.3" ry="2.8" fill={ZARI} transform="rotate(45)" />
              <ellipse rx="1.3" ry="2.8" fill={ZARI} transform="rotate(-45)" />
              <circle r="1.2" fill={accent} />
            </g>
          ))}
          {[0, 20, 40].map((x) => <path key={x} d={`M${x} 7.5 l3 3 l-3 3 l-3 -3z`} fill={ZARI} />)}
          {/* temple teeth (kotikomma) running into the body */}
          {[0, 10, 20, 30].map((x) => (
            <g key={x}>
              <path d={`M${x} 23 L${x + 10} 23 L${x + 5} 37z`} fill={kath} />
              <path d={`M${x + 1.5} 23 L${x + 5} 33 L${x + 8.5} 23`} fill="none" stroke={ZARI} strokeWidth=".8" />
              <circle cx={x + 5} cy="26.5" r="1" fill={ZARI_LIGHT} />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#kath-${id})`} />
    </svg>
  );
}

/** A rui-phool (cotton flower) butti, for section ornaments. */
export function RuiPhool({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="-10 -10 20 20" aria-hidden="true" role="presentation">
      <ellipse rx="3" ry="8" fill={ZARI} />
      <ellipse rx="8" ry="3" fill={ZARI} />
      <ellipse rx="2.4" ry="6.5" fill={ZARI_LIGHT} transform="rotate(45)" />
      <ellipse rx="2.4" ry="6.5" fill={ZARI_LIGHT} transform="rotate(-45)" />
      <circle r="2.6" fill="#b3125c" />
    </svg>
  );
}

/** A calligraphic swash, drawn under a calligraphy line. */
export function Swash({ className = "" }: { className?: string }) {
  return (
    <svg className={`swash ${className}`} viewBox="0 0 240 14" preserveAspectRatio="none" aria-hidden="true" role="presentation">
      <path d="M2 9 C 40 1, 80 13, 120 7 S 200 1, 238 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M60 10 C 90 6, 130 12, 170 8" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity=".7" />
      <circle cx="238" cy="6" r="2.4" fill="currentColor" />
    </svg>
  );
}
