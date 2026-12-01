"use server";

import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { BookingError, createPendingBooking, releaseBooking, startPayment } from "@/lib/bookings";
import { rateLimit } from "@/lib/ratelimit";
import { audit } from "@/lib/audit";
import { bookingRequestSchema, fieldErrors, type FormState } from "@/lib/validation";

export async function createBookingAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!(await rateLimit(`book:${user.id}`, 10, 10 * 60_000))) return { message: "Too many booking attempts. Please wait a few minutes." };

  const items = [...form.entries()]
    .filter(([k]) => k.startsWith("qty_"))
    .map(([k, v]) => ({ ticketTypeId: k.slice(4), quantity: Number(v) }));
  const parsed = bookingRequestSchema.safeParse({
    festivalId: form.get("festivalId"),
    sittingId: form.get("sittingId") ?? "",
    items,
    phone: form.get("phone"),
    allergyNotes: form.get("allergyNotes"),
    acceptPolicy: form.get("acceptPolicy"),
    interests: form.getAll("interest").map(String),
    promoCode: form.get("promoCode") ?? "",
    redeemPoints: form.get("redeemPoints") ?? "",
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  let paymentUrl: string;
  let bookingId: string | null = null;
  try {
    const booking = await createPendingBooking({ ...parsed.data, userId: user.id, userEmail: user.email });
    bookingId = booking.id;
    await audit(user.id, "booking.created", "Booking", booking.id, { reference: booking.reference, seats: booking.seats, total: booking.totalPence });
    paymentUrl = await startPayment(booking.id, user.email);
  } catch (e) {
    // If the booking was made but payment couldn't start, free the seats straight away.
    if (bookingId) await releaseBooking(bookingId, "CANCELLED", user.id);
    if (e instanceof BookingError) return { message: e.message };
    console.error("booking failed", e);
    return { message: "Something went wrong while booking. Nothing has been charged. Please try again." };
  }
  redirect(paymentUrl);
}
