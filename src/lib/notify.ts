import "server-only";
import { db } from "./db";
import { getContent } from "./site-content";
import { appUrl } from "./payments";
import { sendEmail, type Attachment, type SendResult } from "./mailer";
import { FESTIVAL_SECTIONS, label } from "./constants";
import {
  bookingConfirmedEmail, bookingIcs, bookingRefundedEmail, passwordChangedEmail, passwordResetEmail, reminderEmail, testEmail, waitlistEmail,
  type BookingEmailData, type Brand,
} from "./email-templates";
import { RESET_MINUTES, resetUrl } from "./reset-token";

// The emails the site sends to guests. Each function loads what it needs and never throws.

export async function brand(): Promise<Brand> {
  const g = await getContent("general");
  return { siteName: g.siteName, siteNameMr: g.siteNameMr, contactEmail: g.contactEmail, appUrl: appUrl() };
}

async function loadBooking(bookingId: string) {
  const b = await db.booking.findUnique({
    where: { id: bookingId },
    include: { user: { select: { id: true, name: true, email: true } }, festival: { include: { venue: true } }, sitting: true, lines: true, offer: { select: { name: true } } },
  });
  if (!b) return null;
  const data: BookingEmailData = {
    reference: b.reference,
    guestName: b.user.name,
    festivalTitle: b.festival.title,
    festivalTitleMr: b.festival.titleMr,
    festivalSlug: b.festival.slug,
    sittingLabel: b.sitting.label,
    startsAt: b.sitting.startsAt,
    endsAt: b.sitting.endsAt,
    venue: b.festival.venue,
    lines: b.lines.map((l) => ({ quantity: l.quantity, name: l.name, totalPence: l.totalPence })),
    discountPence: b.discountPence,
    offerName: b.offer?.name,
    pointsRedeemed: b.pointsRedeemed,
    pointsValuePence: b.pointsValuePence,
    feePence: b.feePence,
    totalPence: b.totalPence,
    currency: b.currency,
    pointsEarned: b.pointsEarned,
    allergyNotes: b.allergyNotes,
    dressCode: b.festival.dressCode,
    instructions: b.festival.instructions,
    cancellationPolicy: b.festival.cancellationPolicy,
  };
  return { booking: b, data };
}

const failed = (error: string): SendResult => ({ ok: false, status: "FAILED", logId: null, error });

async function safely(kind: string, fn: () => Promise<SendResult>): Promise<SendResult> {
  try {
    return await fn();
  } catch (e) {
    console.error(`email ${kind} could not be prepared`, e);
    return failed("The email could not be prepared");
  }
}

export function emailBookingConfirmed(bookingId: string) {
  return safely("BOOKING_CONFIRMED", async () => {
    const loaded = await loadBooking(bookingId);
    if (!loaded) return failed("Booking not found");
    const b = await brand();
    const mail = bookingConfirmedEmail(b, loaded.data);
    const ics: Attachment = { filename: `${loaded.data.reference}.ics`, content: bookingIcs(b, loaded.data), contentType: "text/calendar" };
    return sendEmail({
      ...mail, to: loaded.booking.user.email, kind: "BOOKING_CONFIRMED", replyTo: b.contactEmail || null, attachments: [ics],
      bookingId, userId: loaded.booking.userId, idempotencyKey: `booking-confirmed-${bookingId}`,
    });
  });
}

export function emailBookingRefunded(bookingId: string) {
  return safely("BOOKING_REFUNDED", async () => {
    const loaded = await loadBooking(bookingId);
    if (!loaded) return failed("Booking not found");
    const b = await brand();
    return sendEmail({
      ...bookingRefundedEmail(b, loaded.data), to: loaded.booking.user.email, kind: "BOOKING_REFUNDED", replyTo: b.contactEmail || null,
      bookingId, userId: loaded.booking.userId, idempotencyKey: `booking-refunded-${bookingId}`,
    });
  });
}

/** Tells a waiting guest that seats are free. */
export function emailWaitlistSeats(interestId: string) {
  return safely("WAITLIST", async () => {
    const w = await db.festivalInterest.findUnique({ where: { id: interestId }, include: { user: true, festival: { include: { sittings: true } } } });
    if (!w) return failed("Waitlist entry not found");
    const sitting = w.sittingId ? w.festival.sittings.find((s) => s.id === w.sittingId) : null;
    const wants = [w.offering ? `${label(FESTIVAL_SECTIONS, w.offering)} seats` : "Seats", sitting ? `in the ${sitting.label} sitting` : ""].filter(Boolean).join(" ");
    const b = await brand();
    return sendEmail({
      ...waitlistEmail(b, { guestName: w.user.name, festivalTitle: w.festival.title, festivalSlug: w.festival.slug, wants, partySize: w.partySize, startsAt: sitting?.startsAt ?? w.festival.startsAt }),
      to: w.user.email, kind: "WAITLIST", replyTo: b.contactEmail || null, userId: w.userId,
    });
  });
}

/** Sends the "see you soon" email to every confirmed guest of a festival who hasn't had one, for sittings still to come. */
export async function sendFestivalReminders(festivalId: string) {
  const bookings = await db.booking.findMany({
    where: { festivalId, status: "CONFIRMED", reminderSentAt: null, sitting: { startsAt: { gt: new Date() } } },
    select: { id: true },
  });
  let sent = 0;
  let failedCount = 0;
  for (const { id } of bookings) {
    const res = await safely("REMINDER", async () => {
      const loaded = await loadBooking(id);
      if (!loaded) return failed("Booking not found");
      const b = await brand();
      return sendEmail({
        ...reminderEmail(b, loaded.data), to: loaded.booking.user.email, kind: "REMINDER", replyTo: b.contactEmail || null,
        bookingId: id, userId: loaded.booking.userId, idempotencyKey: `reminder-${id}`,
      });
    });
    if (res.ok) {
      sent++;
      await db.booking.update({ where: { id }, data: { reminderSentAt: new Date() } });
    } else failedCount++;
  }
  return { sent, failed: failedCount, total: bookings.length };
}

export function emailTest(to: string, adminName: string) {
  return safely("TEST", async () => {
    const b = await brand();
    return sendEmail({ ...testEmail(b, adminName), to, kind: "TEST", replyTo: b.contactEmail || null });
  });
}

/** The "forgot password" email. The link is blanked out of the email log, so admins never see it. */
export function emailPasswordReset(user: { id: string; name: string; email: string }, token: string) {
  return safely("PASSWORD_RESET", async () => {
    const b = await brand();
    return sendEmail({
      ...passwordResetEmail(b, { name: user.name, url: resetUrl(b.appUrl, token), minutes: RESET_MINUTES }),
      to: user.email, kind: "PASSWORD_RESET", replyTo: b.contactEmail || null, userId: user.id, logRedact: [token, encodeURIComponent(token)],
    });
  });
}

export function emailPasswordChanged(user: { id: string; name: string; email: string }) {
  return safely("PASSWORD_CHANGED", async () => {
    const b = await brand();
    return sendEmail({ ...passwordChangedEmail(b, { name: user.name, when: new Date() }), to: user.email, kind: "PASSWORD_CHANGED", replyTo: b.contactEmail || null, userId: user.id });
  });
}

/** Sends a logged email again, exactly as it was. */
export async function resendLoggedEmail(logId: string) {
  const log = await db.emailLog.findUnique({ where: { id: logId } });
  if (!log) return failed("Email not found");
  if (log.kind === "PASSWORD_RESET") return failed("Reset links can't be sent again from here: the guest can ask for a new one on the log-in page");
  let attachments: Attachment[] | undefined;
  try {
    attachments = log.attachments ? (JSON.parse(log.attachments) as Attachment[]) : undefined;
  } catch {
    attachments = undefined;
  }
  return sendEmail({ to: log.to, subject: log.subject, html: log.html, text: log.text, kind: log.kind, replyTo: log.replyTo, attachments, bookingId: log.bookingId, userId: log.userId });
}
