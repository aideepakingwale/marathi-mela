import type { MediaAsset } from "@prisma/client";
import { formatBytes, mediaUrl } from "@/lib/media-types";
import { MediaUploader } from "./media-uploader";
import { deleteMediaAction, moveMediaAction, setCoverAction, updateMediaTextAction } from "@/app/admin/media-actions";

/** Admin gallery: upload, choose the cover photo, reorder, describe and delete photos and videos. */
export function MediaManager({ media, menuItemId, festivalId, heroSlideId, slot, title, intro }: { media: MediaAsset[]; menuItemId?: string; festivalId?: string; heroSlideId?: string; slot?: string; title: string; intro?: string }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl">{title}</h2>
        <p className="text-sm text-muted">{intro ?? "Use your own photos and videos of the food you serve. The ★ cover photo appears on menus and cards. Add a short description to each photo for guests using screen readers."}</p>
      </div>
      <MediaUploader menuItemId={menuItemId} festivalId={festivalId} heroSlideId={heroSlideId} slot={slot} />
      {media.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((m, i) => (
            <li key={m.id} className={`card overflow-hidden ${m.isCover ? "ring-2 ring-zari" : ""}`}>
              <div className="relative aspect-[4/3] bg-ink">
                {m.kind === "IMAGE" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrl(m.fileName)} alt={m.alt ?? ""} className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <video src={mediaUrl(m.fileName)} className="h-full w-full object-cover" controls preload="metadata" playsInline />
                )}
                <span className="absolute left-2 top-2 badge bg-white/90 text-ink">{m.kind === "VIDEO" ? "▶ Video" : m.isCover ? "★ Cover" : "Photo"}</span>
              </div>
              <div className="p-3 space-y-2">
                <form action={updateMediaTextAction} className="space-y-2">
                  <input type="hidden" name="id" value={m.id} />
                  {m.kind === "IMAGE" && <input name="alt" defaultValue={m.alt ?? ""} placeholder="Describe the photo" className="input py-1 text-sm" aria-label="Photo description" maxLength={160} />}
                  <input name="caption" defaultValue={m.caption ?? ""} placeholder="Caption (optional)" className="input py-1 text-sm" aria-label="Caption" maxLength={200} />
                  <input name="credit" defaultValue={m.credit ?? ""} placeholder="Credit, if not your own photo" className="input py-1 text-sm" aria-label="Photo credit and licence" maxLength={200} />
                  <button className="btn btn-ghost btn-sm">Save text</button>
                </form>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {m.kind === "IMAGE" && !m.isCover && (
                    <form action={setCoverAction}><input type="hidden" name="id" value={m.id} /><button className="underline">★ Make cover</button></form>
                  )}
                  {i > 0 && <form action={moveMediaAction}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="dir" value="up" /><button className="underline" aria-label="Move earlier">←</button></form>}
                  {i < media.length - 1 && <form action={moveMediaAction}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="dir" value="down" /><button className="underline" aria-label="Move later">→</button></form>}
                  <span className="text-muted ml-auto">{formatBytes(m.sizeBytes)}</span>
                  <form action={deleteMediaAction}><input type="hidden" name="id" value={m.id} /><button className="underline text-[#a3122a]">Delete</button></form>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
