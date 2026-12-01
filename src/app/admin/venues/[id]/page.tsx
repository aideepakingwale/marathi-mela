import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { VenueForm } from "../venue-form";
import { deleteVenueAction } from "../../catalogue-actions";

export default async function EditVenuePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const venue = await db.venue.findUnique({ where: { id }, include: { _count: { select: { festivals: true } } } });
  if (!venue) notFound();
  return (
    <div className="space-y-6 max-w-3xl">
      <Link href="/admin/venues" className="text-sm underline text-muted">← Venues</Link>
      <h1 className="text-3xl">{venue.name}</h1>
      <VenueForm venue={venue} />
      {venue._count.festivals === 0 ? (
        <form action={deleteVenueAction}><input type="hidden" name="id" value={venue.id} /><button className="btn btn-danger btn-sm">Delete venue</button></form>
      ) : (
        <p className="text-sm text-muted">Used by {venue._count.festivals} festival(s), so it can’t be deleted.</p>
      )}
    </div>
  );
}
