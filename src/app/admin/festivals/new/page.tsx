import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { FestivalForm } from "../festival-form";

export const metadata = { title: "Host a festival" };

export default async function NewFestivalPage() {
  await requireAdmin();
  const venues = await db.venue.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, capacity: true } });
  return (
    <div className="space-y-6 max-w-4xl">
      <Link href="/admin/festivals" className="text-sm underline text-muted">← Festivals</Link>
      <h1 className="text-3xl">Host a new festival</h1>
      {!venues.length ? (
        <p className="notice">Add a venue first. <Link className="underline font-semibold" href="/admin/venues">Add a venue</Link></p>
      ) : (
        <>
          <p className="text-muted">Save it as a draft first. Then add sittings, tickets and the menu, and publish.</p>
          <FestivalForm venues={venues} />
        </>
      )}
    </div>
  );
}
