import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { MediaManager } from "@/components/media-manager";
import { SlideForm } from "../slide-form";
import { deleteSlideAction } from "../../slide-actions";

export const metadata = { title: "Edit slide" };
export const dynamic = "force-dynamic";

export default async function EditSlidePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { created } = await searchParams;
  const [slide, festivals] = await Promise.all([
    db.heroSlide.findUnique({ where: { id }, include: { media: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } } }),
    db.festival.findMany({ orderBy: { startsAt: "desc" }, select: { id: true, title: true } }),
  ]);
  if (!slide) notFound();
  return (
    <div className="space-y-8 max-w-4xl">
      <Link href="/admin/slides" className="text-sm underline text-muted">← Home slides</Link>
      <h1 className="text-3xl">Edit slide</h1>
      {created && <p className="notice notice-ok">Slide created. Now add its dishes below.</p>}
      <MediaManager
        title="Dishes on this slide"
        intro="Upload 1 to 4 dish photos with transparent backgrounds (PNG or WebP cut-outs) so they float on the woven background. The ★ cover is the big centre dish; the others sit around it."
        media={slide.media}
        heroSlideId={slide.id}
      />
      <section>
        <h2 className="text-2xl mb-3">Text and buttons</h2>
        <SlideForm slide={slide} festivals={festivals} />
      </section>
      <form action={deleteSlideAction}>
        <input type="hidden" name="id" value={slide.id} />
        <button className="btn btn-danger btn-sm">Delete slide</button>
      </form>
    </div>
  );
}
