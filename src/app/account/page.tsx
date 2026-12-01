import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { expireStaleHolds } from "@/lib/bookings";
import { memberSummary } from "@/lib/loyalty";
import { formatPence } from "@/lib/money";
import { formatDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "My bookings" };
export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const user = await requireUser("/account");
  const { password } = await searchParams;
  await expireStaleHolds();
  const member = await memberSummary(user.id);
  const bookings = await db.booking.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { festival: true, sitting: true },
  });
  const now = new Date();
  const upcoming = bookings.filter((b) => b.status === "CONFIRMED" && b.sitting.endsAt > now);
  const unpaid = bookings.filter((b) => b.status === "PENDING_PAYMENT" && (!b.holdExpiresAt || b.holdExpiresAt > now));
  const other = bookings.filter((b) => !upcoming.includes(b));

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <p lang="mr" className="font-display text-saffron">नमस्कार, {user.name.split(" ")[0]}</p>
      <h1 className="text-4xl">My bookings</h1>
      <p className="text-muted mt-1">{user.email}</p>
      {unpaid.map((b) => (
        <p key={b.id} className="notice mt-4" role="status">
          <strong>{b.festival.title}</strong> ({b.reference}) isn’t paid yet. Seats are held until {b.holdExpiresAt ? formatTime(b.holdExpiresAt) : "shortly"}.{" "}
          <Link href={`/bookings/${b.reference}`} className="underline font-semibold">Finish paying</Link>
        </p>
      ))}
      {password === "changed" && <p className="notice-ok mt-4" role="status">Your password has been changed and you’re logged in. Any other devices have been logged out.</p>}

      {member.scheme.enabled && (
        <section className="mt-6 card p-5 bg-gradient-to-r from-turmeric-light to-saffron-light" aria-labelledby="loyalty-h">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 id="loyalty-h" className="text-2xl">{member.scheme.name} {member.scheme.nameMr && <span lang="mr" className="text-base text-saffron">{member.scheme.nameMr}</span>}</h2>
              {member.tier && <p className="mt-1"><span className="badge text-white" style={{ background: member.tier.color }}>{member.tier.name}</span> <span className="text-sm text-muted">{member.tier.perks}</span></p>}
            </div>
            <p className="text-right"><span className="block text-3xl font-bold">{member.balance}</span><span className="text-sm text-muted">points (worth {formatPence(member.balance * member.scheme.pointValuePence)})</span></p>
          </div>
          {member.next && <p className="mt-3 text-sm">{member.next.minLifetimePoints - member.lifetime} more points to reach <strong>{member.next.name}</strong>.</p>}
          <p className="mt-1 text-xs text-muted">Earn {member.scheme.pointsPerPound} points per £1. Use from {member.scheme.minRedeemPoints} points, for up to {member.scheme.maxRedeemPercent}% of a booking.{member.scheme.expiryMonths ? ` Points last ${member.scheme.expiryMonths} months.` : ""}</p>
        </section>
      )}

      <h2 className="mt-8 text-2xl">Coming up</h2>
      {upcoming.length ? (
        <ul className="mt-3 grid gap-4 sm:grid-cols-2">
          {upcoming.map((b) => (
            <li key={b.id} className="card p-5">
              <p className="font-mono text-sm text-muted">{b.reference}</p>
              <p className="font-display text-xl text-maroon">{b.festival.title}</p>
              <p>{formatDate(b.sitting.startsAt)} · {b.sitting.label} {formatTime(b.sitting.startsAt)}</p>
              <p className="text-sm text-muted">{b.seats} seat{b.seats === 1 ? "" : "s"} · {formatPence(b.totalPence)}</p>
              <Link href={`/bookings/${b.reference}`} className="btn btn-secondary btn-sm mt-3">View booking</Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 notice">No upcoming bookings. <Link href="/festivals" className="underline font-semibold">See festivals</Link></p>
      )}

      {other.length > 0 && (
        <>
          <h2 className="mt-10 text-2xl">History</h2>
          <div className="mt-3 overflow-x-auto card">
            <table className="table">
              <thead><tr><th>Reference</th><th>Festival</th><th>Date</th><th>Status</th><th>Total</th></tr></thead>
              <tbody>
                {other.map((b) => (
                  <tr key={b.id}>
                    <td><Link className="underline font-mono" href={`/bookings/${b.reference}`}>{b.reference}</Link></td>
                    <td>{b.festival.title}</td>
                    <td>{formatDate(b.sitting.startsAt)}</td>
                    <td>{b.status.replace("_", " ").toLowerCase()}</td>
                    <td>{formatPence(b.totalPence)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
