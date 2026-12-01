import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { mediaUrl } from "@/lib/media-types";
import { moveSlideAction, toggleSlideAction } from "../slide-actions";
import { THEMES } from "./slide-form";

export const metadata = { title: "Home slides" };
export const dynamic = "force-dynamic";

export default async function SlidesPage() {
  await requireAdmin();
  const slides = await db.heroSlide.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { festival: { select: { title: true } }, media: { orderBy: [{ isCover: "desc" }, { sortOrder: "asc" }], select: { fileName: true, kind: true } } },
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl">Home slides</h1>
          <p className="text-muted">The carousel at the top of the home page. Each slide shows a group of dishes, a headline and key points.</p>
        </div>
        <Link href="/admin/slides/new" className="btn btn-primary">New slide</Link>
      </div>
      <ul className="space-y-3">
        {slides.map((s, i) => (
          <li key={s.id} className={`card card-kath p-4 pt-6 flex flex-wrap items-center gap-4 ${s.active ? "" : "opacity-60"}`}>
            <div className="flex -space-x-4">
              {s.media.filter((m) => m.kind === "IMAGE").slice(0, 3).map((m) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={m.fileName} src={mediaUrl(m.fileName)} alt="" className="h-14 w-14 rounded-full object-cover ring-2 ring-white bg-cream" />
              ))}
              {!s.media.length && <span className="h-14 w-14 rounded-full bg-sand grid place-items-center text-xs text-muted">No dishes</span>}
            </div>
            <div className="flex-1 min-w-48">
              {s.eyebrow && <p lang="mr" className="eyebrow text-base">{s.eyebrow}</p>}
              <p className="font-display text-xl text-maroon">{s.title.replace(/\*/g, "")}</p>
              <p className="text-sm text-muted">{THEMES.find((t) => t.value === s.theme)?.label}{s.festival ? ` · linked to ${s.festival.title}` : ""} · {s.media.length} dish photo{s.media.length === 1 ? "" : "s"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {i > 0 && <form action={moveSlideAction}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="dir" value="up" /><button className="underline" aria-label="Move earlier">↑</button></form>}
              {i < slides.length - 1 && <form action={moveSlideAction}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="dir" value="down" /><button className="underline" aria-label="Move later">↓</button></form>}
              <form action={toggleSlideAction}><input type="hidden" name="id" value={s.id} /><button className="underline">{s.active ? "Showing · hide" : "Hidden · show"}</button></form>
              <Link href={`/admin/slides/${s.id}`} className="btn btn-secondary btn-sm">Edit</Link>
            </div>
          </li>
        ))}
        {!slides.length && <li className="notice">No slides yet. The home page shows its standard hero until you add one.</li>}
      </ul>
    </div>
  );
}
