import type { SitePhoto } from "@/lib/queries";

/** A real photo with its caption and credit line (needed for Creative Commons photos). */
export function RealPhoto({ photo, className = "", imgClassName = "", label }: { photo: SitePhoto; className?: string; imgClassName?: string; label?: string }) {
  return (
    <figure className={`overflow-hidden rounded-2xl bg-white shadow-xl border-4 border-zari ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.url} alt={photo.alt ?? label ?? ""} loading="lazy" className={`w-full object-cover ${imgClassName}`} />
      {(label || photo.caption || photo.credit) && (
        <figcaption className="px-3 py-2 text-sm">
          {label && <span className="font-display text-lg text-maroon">{label}</span>}
          {photo.caption && <span className="block text-muted">{photo.caption}</span>}
          {photo.credit && <span className="block text-[11px] text-muted/80">{photo.credit}</span>}
        </figcaption>
      )}
    </figure>
  );
}
