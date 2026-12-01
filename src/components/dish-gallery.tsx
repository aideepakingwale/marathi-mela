"use client";

import { useEffect, useRef, useState } from "react";

export type GalleryItem = { id: string; kind: string; url: string; alt: string | null; caption: string | null; credit?: string | null };

/** A thumbnail that opens a full-screen gallery of a dish's photos and videos. */
export function DishGallery({ items, title, className = "", layout = "cover", captions = false }: { items: GalleryItem[]; title: string; className?: string; layout?: "cover" | "grid"; captions?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  const cover = items.find((m) => m.kind === "IMAGE") ?? null;
  const photos = items.filter((m) => m.kind === "IMAGE").length;
  const videos = items.length - photos;

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setI((x) => (x + 1) % items.length);
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + items.length) % items.length);
    };
    d.addEventListener("keydown", onKey);
    return () => d.removeEventListener("keydown", onKey);
  }, [items.length]);

  if (!items.length) return null;
  const cur = items[i];
  const open = (k: number) => { setI(k); dialog.current?.showModal(); };

  return (
    <>
      {layout === "grid" ? (
        <ul className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${className}`}>
          {items.map((m, k) => (
            <li key={m.id} className={captions ? "card card-lift overflow-hidden" : undefined}>
              <button type="button" onClick={() => open(k)} className="group relative block aspect-[4/3] w-full overflow-hidden rounded-xl bg-ink" aria-label={`Open ${m.kind === "VIDEO" ? "video" : "photo"} ${k + 1}${m.caption ? `: ${m.caption}` : ""}`}>
                {m.kind === "IMAGE" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.url} alt={m.alt ?? ""} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
                ) : (
                  <>
                    <video src={`${m.url}#t=0.5`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
                    <span className="absolute inset-0 grid place-items-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-white/85 text-xl text-maroon">▶</span></span>
                  </>
                )}
              </button>
              {captions && m.caption && <p className="px-3 py-2 text-sm font-medium text-maroon">{m.caption}</p>}
            </li>
          ))}
        </ul>
      ) : (
      <button type="button" onClick={() => open(Math.max(0, items.indexOf(cover ?? items[0])))} className={`group relative overflow-hidden rounded-xl bg-ink ${className}`} aria-label={`See photos and videos of ${title} (${items.length})`}>
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover.url} alt={cover.alt ?? title} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
        ) : (
          <video src={`${items[0].url}#t=0.5`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
        )}
        {(items.length > 1 || videos > 0) && (
          <span className="absolute bottom-1.5 right-1.5 badge bg-black/65 text-white">
            {photos > 0 && `📷 ${photos}`}{photos > 0 && videos > 0 && " · "}{videos > 0 && `▶ ${videos}`}
          </span>
        )}
      </button>
      )}
      <dialog ref={dialog} className="m-auto w-[min(960px,94vw)] rounded-2xl bg-ink p-0 text-cream backdrop:bg-black/80" aria-label={`${title} photos and videos`} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <div className="relative">
          <div className="aspect-[4/3] sm:aspect-video bg-black grid place-items-center">
            {cur.kind === "IMAGE" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={cur.id} src={cur.url} alt={cur.alt ?? title} className="max-h-full max-w-full object-contain" />
            ) : (
              <video key={cur.id} src={cur.url} controls autoPlay playsInline className="max-h-full max-w-full" />
            )}
          </div>
          <button type="button" onClick={() => dialog.current?.close()} className="absolute right-2 top-2 btn btn-sm bg-white/90 text-ink" aria-label="Close">✕</button>
          {items.length > 1 && (
            <>
              <button type="button" onClick={() => setI((i - 1 + items.length) % items.length)} className="absolute left-2 top-1/2 -translate-y-1/2 btn bg-white/85 text-ink" aria-label="Previous">‹</button>
              <button type="button" onClick={() => setI((i + 1) % items.length)} className="absolute right-2 top-1/2 -translate-y-1/2 btn bg-white/85 text-ink" aria-label="Next">›</button>
            </>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <p><span className="font-display text-lg text-zari-light">{title}</span>{cur.caption && <span className="text-sand"> · {cur.caption}</span>}{cur.credit && <span className="block text-xs text-sand/80">{cur.credit}</span>}</p>
          <p className="text-sm text-sand whitespace-nowrap">{i + 1} / {items.length}</p>
        </div>
        {items.length > 1 && (
          <div className="flex gap-2 overflow-x-auto px-4 pb-4">
            {items.map((m, k) => (
              <button key={m.id} type="button" onClick={() => setI(k)} className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg ${k === i ? "ring-2 ring-zari" : "opacity-70"}`} aria-label={`Show item ${k + 1}`}>
                {m.kind === "IMAGE" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full w-full place-items-center bg-maroon text-xl">▶</span>
                )}
              </button>
            ))}
          </div>
        )}
      </dialog>
    </>
  );
}
