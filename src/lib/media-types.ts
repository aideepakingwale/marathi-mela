// What may be uploaded, recognised from the file's own bytes rather than its name or the browser's claim.

export type MediaKind = "IMAGE" | "VIDEO";
export type Sniffed = { kind: MediaKind; mime: string; ext: string };

export const LIMITS = {
  IMAGE: 10 * 1024 * 1024, // 10 MB
  VIDEO: 80 * 1024 * 1024, // 80 MB: about a minute of phone video at 1080p
  filesPerUpload: 12,
  perOwner: 40,
};

export const ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm";

const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);
const ascii = (b: Uint8Array, from: number, len: number) => String.fromCharCode(...b.slice(from, from + len));

/** Identifies JPEG, PNG, WebP, MP4, MOV and WebM from their first bytes. Everything else is refused. */
export function sniffMedia(head: Uint8Array): Sniffed | null {
  if (head.length < 12) return null;
  if (startsWith(head, [0xff, 0xd8, 0xff])) return { kind: "IMAGE", mime: "image/jpeg", ext: "jpg" };
  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { kind: "IMAGE", mime: "image/png", ext: "png" };
  if (ascii(head, 0, 4) === "RIFF" && ascii(head, 8, 4) === "WEBP") return { kind: "IMAGE", mime: "image/webp", ext: "webp" };
  if (startsWith(head, [0x1a, 0x45, 0xdf, 0xa3])) return { kind: "VIDEO", mime: "video/webm", ext: "webm" };
  if (ascii(head, 4, 4) === "ftyp") {
    const brand = ascii(head, 8, 4);
    if (brand === "qt  ") return { kind: "VIDEO", mime: "video/quicktime", ext: "mov" };
    // HEIC photos also use ftyp; browsers can't show them, so they're refused with a hint.
    if (/^(heic|heix|mif1|msf1|avif)$/.test(brand)) return null;
    return { kind: "VIDEO", mime: "video/mp4", ext: "mp4" };
  }
  return null;
}

/** Stored names are random hex plus a known extension, so a request can never point outside the upload folder. */
export const SAFE_FILE_NAME = /^[a-f0-9]{32}\.(jpg|png|webp|mp4|mov|webm)$/;

export const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm",
};

/** Site-wide photo places, filled from Admin > Site photos. Until a photo is uploaded the drawing is shown. */
export const SITE_SLOTS = [
  { value: "HERO", label: "Home page hero", hint: "A full thali or the spread on the table. Landscape or square works best." },
  { value: "NAUVARI", label: "Nauvari saree", hint: "Someone in a nine-yard nauvari, ideally at one of your melas (with their permission)." },
  { value: "PAITHANI", label: "Paithani silk", hint: "A Paithani saree or its peacock-and-lotus border, close up." },
  { value: "PHETA", label: "Pheta", hint: "A saffron Kolhapuri or Puneri pheta being worn." },
  { value: "ATMOSPHERE", label: "Mela moments", hint: "Guests, rangoli, the pangat, cooking: shown as a gallery on the home page." },
  { value: "PORTFOLIO", label: "Our cook: food portfolio", hint: "Dishes she has cooked, shown on the Our cook page. The ★ cover leads the page." },
  { value: "BRAND", label: "Brand logo", hint: "The Mai Ka Zaika logo, shown on the Our cook page." },
] as const;
export type SiteSlot = (typeof SITE_SLOTS)[number]["value"];
export const isSiteSlot = (v: string): v is SiteSlot => SITE_SLOTS.some((s) => s.value === v);

export function mediaUrl(fileName: string) {
  return `/media/${fileName}`;
}

export function formatBytes(n: number) {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}
