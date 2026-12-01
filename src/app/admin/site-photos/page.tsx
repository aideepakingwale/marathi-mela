import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { SITE_SLOTS } from "@/lib/media-types";
import { MediaManager } from "@/components/media-manager";

export const metadata = { title: "Site photos" };
export const dynamic = "force-dynamic";

export default async function SitePhotosPage() {
  await requireAdmin();
  const media = await db.mediaAsset.findMany({ where: { slot: { not: null } }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  return (
    <div className="space-y-10 max-w-5xl">
      <div>
        <h1 className="text-3xl">Site photos</h1>
        <p className="text-muted mt-1">
          Real photos for the home page and festival pages. Each place shows its ★ cover photo; until you upload one, a drawing is shown instead.
          Use your own photos where you can. For anyone else’s photo, make sure the licence allows commercial use and fill in the credit.
          Ask permission before using photos of guests.
        </p>
      </div>
      {SITE_SLOTS.map((s) => (
        <div key={s.value} className="card p-5">
          <MediaManager title={s.label} intro={s.hint} slot={s.value} media={media.filter((m) => m.slot === s.value)} />
        </div>
      ))}
    </div>
  );
}
