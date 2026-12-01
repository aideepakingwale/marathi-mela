import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { VenueForm } from "./venue-form";

export const metadata = { title: "Venues" };

export default async function VenuesPage() {
  await requireAdmin();
  const venues = await db.venue.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { festivals: true } } } });
  return (
    <div className="space-y-8">
      <h1 className="text-3xl">Venues</h1>
      <div className="overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Venue</th><th>Town</th><th>Capacity</th><th>Kitchen</th><th>Meat</th><th>Festivals</th><th></th></tr></thead>
          <tbody>
            {venues.map((v) => (
              <tr key={v.id}>
                <td className="font-semibold">{v.name}</td><td>{v.city} {v.postcode}</td><td>{v.capacity}</td>
                <td>{v.kitchen.replace("_", " ").toLowerCase()}</td><td>{v.meatAllowed ? "Yes" : "No"}</td><td>{v._count.festivals}</td>
                <td><Link className="underline" href={`/admin/venues/${v.id}`}>Edit</Link></td>
              </tr>
            ))}
            {!venues.length && <tr><td colSpan={7} className="text-muted">No venues yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <section>
        <h2 className="text-2xl mb-3">Add a venue</h2>
        <VenueForm />
      </section>
    </div>
  );
}
