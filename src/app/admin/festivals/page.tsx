import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/time";
import { seatsTaken } from "@/lib/pricing";

export const metadata = { title: "Festivals" };
export const dynamic = "force-dynamic";

export default async function AdminFestivalsPage() {
  await requireAdmin();
  const festivals = await db.festival.findMany({
    orderBy: { startsAt: "desc" },
    include: { venue: true, sittings: { include: { bookings: { select: { seats: true, status: true, holdExpiresAt: true } } } }, _count: { select: { menuItems: true, ticketTypes: true, interests: true } } },
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Festivals</h1>
        <Link href="/admin/festivals/new" className="btn btn-primary">Host a new festival</Link>
      </div>
      <div className="overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Festival</th><th>Date</th><th>Venue</th><th>Status</th><th>Seats</th><th>Menu</th><th>Waitlist</th><th></th></tr></thead>
          <tbody>
            {festivals.map((f) => {
              const cap = f.sittings.reduce((s, x) => s + x.capacity, 0);
              const sold = f.sittings.reduce((s, x) => s + seatsTaken(x.bookings), 0);
              return (
                <tr key={f.id}>
                  <td className="font-semibold">{f.title}</td><td>{formatDate(f.startsAt)}</td><td>{f.venue.name}</td>
                  <td>{f.status.toLowerCase()}</td><td>{sold}/{cap}</td><td>{f._count.menuItems} dishes</td><td>{f._count.interests}</td>
                  <td className="whitespace-nowrap"><Link className="underline" href={`/admin/festivals/${f.id}`}>Manage</Link> · <Link className="underline" href={`/admin/festivals/${f.id}/prep`}>Prep sheet</Link></td>
                </tr>
              );
            })}
            {!festivals.length && <tr><td colSpan={8} className="text-muted">No festivals yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
