import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { bookingWhere } from "@/lib/booking-filters";
import { csvResponse } from "@/lib/csv";
import { formatDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user || user.role !== "ADMIN") return new Response("Forbidden", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const bookings = await db.booking.findMany({
    where: bookingWhere(sp), orderBy: [{ sitting: { startsAt: "asc" } }, { createdAt: "asc" }], take: 10_000,
    include: { user: { select: { name: true, email: true } }, festival: { select: { title: true } }, sitting: { select: { label: true, startsAt: true } }, lines: true, offer: { select: { name: true } } },
  });
  const rows: unknown[][] = [
    ["Reference", "Status", "Festival", "Sitting", "Sitting time", "Name", "Email", "Phone", "Seats", "Items", "Allergies / diet", "Subtotal", "Offer", "Offer discount", "Points used", "Points discount", "Fee", "Total", "Payment", "Checked in", "Booked at"],
    ...bookings.map((b) => [
      b.reference, b.status, b.festival.title, b.sitting.label, formatDateTime(b.sitting.startsAt), b.user.name, b.user.email, b.phone ?? "",
      b.seats, b.lines.map((l) => `${l.quantity} x ${l.name}`).join("; "), b.allergyNotes ?? "",
      (b.subtotalPence / 100).toFixed(2), b.offer?.name ?? "", (b.discountPence / 100).toFixed(2), b.pointsRedeemed, (b.pointsValuePence / 100).toFixed(2),
      (b.feePence / 100).toFixed(2), (b.totalPence / 100).toFixed(2), b.paymentProvider, b.checkedInAt ? formatDateTime(b.checkedInAt) : "", formatDateTime(b.createdAt),
    ]),
  ];
  return csvResponse(`bookings-${new Date().toISOString().slice(0, 10)}.csv`, rows);
}
