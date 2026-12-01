// Email content: plain functions that turn booking details into a subject, HTML and plain text.
// No database or network here, so every template can be tested. All guest-entered text is escaped.
import { formatPence } from "./money";
import { formatDate, formatTime } from "./time";

export type Brand = { siteName: string; siteNameMr: string; contactEmail: string; appUrl: string };

export type BookingEmailData = {
  reference: string;
  guestName: string;
  festivalTitle: string;
  festivalTitleMr?: string | null;
  festivalSlug: string;
  sittingLabel: string;
  startsAt: Date;
  endsAt: Date;
  venue: { name: string; addressLine1: string; addressLine2?: string | null; city: string; postcode: string; mapUrl?: string | null };
  lines: { quantity: number; name: string; totalPence: number }[];
  discountPence: number;
  offerName?: string | null;
  pointsRedeemed: number;
  pointsValuePence: number;
  feePence: number;
  totalPence: number;
  currency: string;
  pointsEarned: number;
  allergyNotes?: string | null;
  dressCode?: string | null;
  instructions?: string | null;
  cancellationPolicy?: string | null;
};

export type Email = { subject: string; html: string; text: string };

export function esc(s: string | null | undefined): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const C = { maroon: "#7A1F2B", rani: "#B3125C", saffron: "#E46A0C", cream: "#FAF4E8", ink: "#2A2420", muted: "#6B5A4E", line: "#E8DCC4" };

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";
const lines = (s: string | null | undefined) => (s ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const bookingUrl = (b: Brand, ref: string) => `${b.appUrl}/bookings/${encodeURIComponent(ref)}`;
const when = (d: BookingEmailData) => `${formatDate(d.startsAt)}, ${d.sittingLabel} ${formatTime(d.startsAt)}–${formatTime(d.endsAt)}`;
const where = (d: BookingEmailData) => [d.venue.name, d.venue.addressLine1, d.venue.addressLine2, `${d.venue.city} ${d.venue.postcode}`].filter(Boolean).join(", ");

function button(href: string, label: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="border-radius:999px;background:${C.saffron}"><a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${esc(label)}</a></td></tr></table>`;
}

function rows(pairs: [string, string][]) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:16px 0;border-collapse:collapse">${pairs
    .map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;font-weight:700;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0;vertical-align:top">${v}</td></tr>`)
    .join("")}</table>`;
}

/** The branded frame every email shares: header with the name in English and Marathi, then content, then contact details. */
function layout(b: Brand, preheader: string, body: string): string {
  const contact = b.contactEmail ? `Questions? Reply to this email or write to <a href="mailto:${esc(b.contactEmail)}" style="color:${C.maroon}">${esc(b.contactEmail)}</a>.` : "Questions? Reply to this email.";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(b.siteName)}</title></head>
<body style="margin:0;padding:0;background:${C.cream};font-family:Arial,Helvetica,sans-serif;color:${C.ink};font-size:16px;line-height:1.5">
<div style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid ${C.line}">
<tr><td style="background:${C.maroon};padding:20px 28px;color:#ffffff"><div style="font-size:22px;font-weight:700">${esc(b.siteName)}</div>${b.siteNameMr ? `<div lang="mr" style="font-size:16px;color:#F2D27A">${esc(b.siteNameMr)}</div>` : ""}</td></tr>
<tr><td style="height:6px;background:repeating-linear-gradient(90deg,${C.rani} 0 16px,#D4A72C 16px 20px);background-color:${C.rani}"></td></tr>
<tr><td style="padding:28px">${body}</td></tr>
<tr><td style="padding:20px 28px;border-top:1px solid ${C.line};font-size:13px;color:${C.muted}">${contact}<br><a href="${esc(b.appUrl)}" style="color:${C.maroon}">${esc(b.appUrl.replace(/^https?:\/\//, ""))}</a></td></tr>
</table></td></tr></table></body></html>`;
}

function receiptHtml(d: BookingEmailData) {
  const r = (l: string, v: string, style = "") => `<tr><td style="padding:4px 0;${style}">${l}</td><td align="right" style="padding:4px 0;${style}">${v}</td></tr>`;
  const money = (p: number) => esc(formatPence(p, d.currency));
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:8px 0 16px">
${d.lines.map((l) => r(`${l.quantity} × ${esc(l.name)}`, money(l.totalPence))).join("")}
${d.discountPence > 0 ? r(`Offer${d.offerName ? `: ${esc(d.offerName)}` : ""}`, `−${money(d.discountPence)}`, "color:#1D6B3F") : ""}
${d.pointsValuePence > 0 ? r(`${d.pointsRedeemed} loyalty points`, `−${money(d.pointsValuePence)}`, "color:#1D6B3F") : ""}
${d.feePence > 0 ? r("Booking fee", money(d.feePence), `color:${C.muted}`) : ""}
${r("<strong>Total paid</strong>", `<strong>${money(d.totalPence)}</strong>`, `border-top:1px solid ${C.line};padding-top:8px`)}
</table>`;
}

function receiptText(d: BookingEmailData) {
  const money = (p: number) => formatPence(p, d.currency);
  return [
    ...d.lines.map((l) => `${l.quantity} x ${l.name}: ${money(l.totalPence)}`),
    d.discountPence > 0 ? `Offer${d.offerName ? ` (${d.offerName})` : ""}: -${money(d.discountPence)}` : "",
    d.pointsValuePence > 0 ? `${d.pointsRedeemed} loyalty points: -${money(d.pointsValuePence)}` : "",
    d.feePence > 0 ? `Booking fee: ${money(d.feePence)}` : "",
    `Total paid: ${money(d.totalPence)}`,
  ].filter(Boolean).join("\n");
}

function detailsHtml(b: Brand, d: BookingEmailData) {
  const map = d.venue.mapUrl ? ` · <a href="${esc(d.venue.mapUrl)}" style="color:${C.maroon}">Map</a>` : "";
  return rows([
    ["Reference", `<span style="font-family:monospace;font-size:18px;letter-spacing:2px">${esc(d.reference)}</span>`],
    ["Festival", `<a href="${esc(`${b.appUrl}/festivals/${d.festivalSlug}`)}" style="color:${C.maroon}">${esc(d.festivalTitle)}</a>${d.festivalTitleMr ? ` <span lang="mr">${esc(d.festivalTitleMr)}</span>` : ""}`],
    ["When", esc(when(d))],
    ["Where", esc(where(d)) + map],
    ...(d.allergyNotes ? ([["Allergies", esc(d.allergyNotes)]] as [string, string][]) : []),
    ...(d.dressCode ? ([["Dress code", esc(d.dressCode)]] as [string, string][]) : []),
  ]);
}

function detailsText(d: BookingEmailData) {
  return [
    `Reference: ${d.reference}`,
    `Festival: ${d.festivalTitle}`,
    `When: ${when(d)}`,
    `Where: ${where(d)}`,
    d.venue.mapUrl ? `Map: ${d.venue.mapUrl}` : "",
    d.allergyNotes ? `Allergies: ${d.allergyNotes}` : "",
    d.dressCode ? `Dress code: ${d.dressCode}` : "",
  ].filter(Boolean).join("\n");
}

function instructionsHtml(d: BookingEmailData) {
  const list = lines(d.instructions);
  if (!list.length) return "";
  return `<h2 style="font-size:18px;margin:24px 0 8px;color:${C.maroon}">Before you come</h2><ul style="padding-left:20px;margin:0">${list.map((l) => `<li style="margin:4px 0">${esc(l)}</li>`).join("")}</ul>`;
}

function cancelHtml(b: Brand, d: BookingEmailData) {
  if (!d.cancellationPolicy) return "";
  const how = b.contactEmail ? `reply to this email or write to <a href="mailto:${esc(b.contactEmail)}" style="color:${C.maroon}">${esc(b.contactEmail)}</a>` : "reply to this email";
  return `<p style="font-size:14px;color:${C.muted};margin-top:20px"><strong>Cancelling:</strong> ${esc(d.cancellationPolicy)} To cancel, ${how} with your reference.</p>`;
}

export function bookingConfirmedEmail(b: Brand, d: BookingEmailData): Email {
  const subject = `You're booked in: ${d.festivalTitle}, ${formatDate(d.startsAt)} (${d.reference})`;
  const html = layout(
    b,
    `${d.reference} · ${when(d)}`,
    `<p lang="mr" style="font-size:22px;color:${C.saffron};margin:0">धन्यवाद!</p>
<h1 style="font-size:26px;margin:4px 0 12px;color:${C.maroon}">You're booked in, ${esc(firstName(d.guestName))}</h1>
<p style="margin:0">Your seats are confirmed. Show your reference at the door and please arrive 10 minutes before your sitting.</p>
${detailsHtml(b, d)}
<h2 style="font-size:18px;margin:24px 0 8px;color:${C.maroon}">Receipt</h2>
${receiptHtml(d)}
${d.pointsEarned > 0 ? `<p style="color:#1D6B3F;margin:0">You earned <strong>${d.pointsEarned}</strong> loyalty points with this booking.</p>` : ""}
${instructionsHtml(d)}
${button(bookingUrl(b, d.reference), "View your booking")}
<p style="font-size:14px;color:${C.muted};margin:0">A calendar invite is attached so the date is in your diary.</p>
${cancelHtml(b, d)}`,
  );
  const text = [
    `Dhanyavaad! You're booked in, ${firstName(d.guestName)}.`,
    "Show your reference at the door and please arrive 10 minutes before your sitting.",
    "",
    detailsText(d),
    "",
    "Receipt",
    receiptText(d),
    d.pointsEarned > 0 ? `\nYou earned ${d.pointsEarned} loyalty points with this booking.` : "",
    lines(d.instructions).length ? `\nBefore you come\n${lines(d.instructions).map((l) => `- ${l}`).join("\n")}` : "",
    "",
    `View your booking: ${bookingUrl(b, d.reference)}`,
    d.cancellationPolicy ? `\nCancelling: ${d.cancellationPolicy} To cancel, reply to this email with your reference.` : "",
  ].filter((x) => x !== "").join("\n");
  return { subject, html, text };
}

export function bookingRefundedEmail(b: Brand, d: BookingEmailData): Email {
  const subject = `Refund for ${d.festivalTitle} (${d.reference})`;
  const amount = formatPence(d.totalPence, d.currency);
  const points = d.pointsRedeemed > 0 ? ` The ${d.pointsRedeemed} loyalty points you used are back in your account.` : "";
  const html = layout(
    b,
    `${amount} is on its way back to you`,
    `<h1 style="font-size:24px;margin:0 0 12px;color:${C.maroon}">Your booking has been refunded</h1>
<p style="margin:0">Hello ${esc(firstName(d.guestName))}, we've refunded <strong>${esc(amount)}</strong> for booking <span style="font-family:monospace">${esc(d.reference)}</span>. Card refunds usually show within 5–10 working days.${esc(points)}</p>
${rows([["Festival", esc(d.festivalTitle)], ["When", esc(when(d))], ["Refunded", esc(amount)]])}
${d.totalPence > 0 ? "" : `<p style="margin:0">Nothing was paid for this booking, so there's no money to return.</p>`}
<p style="margin:16px 0 0">We hope to see you at another pangat soon.</p>
${button(`${b.appUrl}/festivals`, "See upcoming festivals")}`,
  );
  const text = [
    `Hello ${firstName(d.guestName)},`,
    "",
    `We've refunded ${amount} for booking ${d.reference} (${d.festivalTitle}, ${when(d)}). Card refunds usually show within 5-10 working days.${points}`,
    "",
    `Upcoming festivals: ${b.appUrl}/festivals`,
  ].join("\n");
  return { subject, html, text };
}

export function reminderEmail(b: Brand, d: BookingEmailData): Email {
  const subject = `See you soon: ${d.festivalTitle}, ${formatDate(d.startsAt)}`;
  const html = layout(
    b,
    `${when(d)} at ${d.venue.name}`,
    `<p lang="mr" style="font-size:20px;color:${C.saffron};margin:0">लवकरच भेटूया!</p>
<h1 style="font-size:24px;margin:4px 0 12px;color:${C.maroon}">See you soon, ${esc(firstName(d.guestName))}</h1>
<p style="margin:0">Your pangat is coming up. Here are your details.</p>
${detailsHtml(b, d)}
${instructionsHtml(d)}
${button(bookingUrl(b, d.reference), "View your booking")}
${cancelHtml(b, d)}`,
  );
  const text = [
    `See you soon, ${firstName(d.guestName)}! Your pangat is coming up.`,
    "",
    detailsText(d),
    lines(d.instructions).length ? `\nBefore you come\n${lines(d.instructions).map((l) => `- ${l}`).join("\n")}` : "",
    "",
    `View your booking: ${bookingUrl(b, d.reference)}`,
  ].filter((x) => x !== "").join("\n");
  return { subject, html, text };
}

export type WaitlistEmailData = { guestName: string; festivalTitle: string; festivalSlug: string; wants: string; partySize: number; startsAt: Date };

export function waitlistEmail(b: Brand, d: WaitlistEmailData): Email {
  const url = `${b.appUrl}/festivals/${d.festivalSlug}`;
  const subject = `Seats are free: ${d.festivalTitle}`;
  const party = d.partySize > 1 ? ` for your party of ${d.partySize}` : "";
  const html = layout(
    b,
    `Book now: seats go to whoever books first`,
    `<h1 style="font-size:24px;margin:0 0 12px;color:${C.maroon}">Good news, ${esc(firstName(d.guestName))}</h1>
<p style="margin:0">You asked us to tell you when ${esc(d.wants.toLowerCase())} came free at <strong>${esc(d.festivalTitle)}</strong> on ${esc(formatDate(d.startsAt))}. There's room now${esc(party)}.</p>
<p style="margin:12px 0 0">Seats aren't held for anyone, so they go to whoever books first.</p>
${button(url, "Book now")}`,
  );
  const text = [
    `Good news, ${firstName(d.guestName)}!`,
    "",
    `You asked us to tell you when ${d.wants.toLowerCase()} came free at ${d.festivalTitle} on ${formatDate(d.startsAt)}. There's room now${party}.`,
    "Seats aren't held for anyone, so they go to whoever books first.",
    "",
    `Book now: ${url}`,
  ].join("\n");
  return { subject, html, text };
}

export function testEmail(b: Brand, adminName: string): Email {
  return {
    subject: `Test email from ${b.siteName}`,
    html: layout(b, "Email is working", `<h1 style="font-size:24px;margin:0 0 12px;color:${C.maroon}">Email is working</h1><p style="margin:0">Hello ${esc(firstName(adminName))}, this test came from the admin panel. Booking confirmations, refunds, reminders and waitlist emails will look like this.</p>`),
    text: `Hello ${firstName(adminName)}, this test came from the admin panel. Email is working.`,
  };
}

export function passwordResetEmail(b: Brand, d: { name: string; url: string; minutes: number }): Email {
  const subject = `Reset your ${b.siteName} password`;
  const html = layout(
    b,
    `This link works for ${d.minutes} minutes`,
    `<h1 style="font-size:24px;margin:0 0 12px;color:${C.maroon}">Reset your password</h1>
<p style="margin:0">Hello ${esc(firstName(d.name))}, someone asked to reset the password for your ${esc(b.siteName)} account. If it was you, choose a new password here:</p>
${button(d.url, "Choose a new password")}
<p style="margin:0;font-size:14px;color:${C.muted}">The link works once, for ${d.minutes} minutes. If the button doesn't work, copy this into your browser:<br><a href="${esc(d.url)}" style="color:${C.maroon};word-break:break-all">${esc(d.url)}</a></p>
<p style="margin:16px 0 0;font-size:14px;color:${C.muted}">If you didn't ask for this, ignore this email: your password stays as it is.</p>`,
  );
  const text = [
    `Hello ${firstName(d.name)},`,
    "",
    `Someone asked to reset the password for your ${b.siteName} account. If it was you, choose a new password here:`,
    d.url,
    "",
    `The link works once, for ${d.minutes} minutes.`,
    "If you didn't ask for this, ignore this email: your password stays as it is.",
  ].join("\n");
  return { subject, html, text };
}

export function passwordChangedEmail(b: Brand, d: { name: string; when: Date }): Email {
  const subject = `Your ${b.siteName} password was changed`;
  const at = `${formatDate(d.when)} at ${formatTime(d.when)}`;
  const help = b.contactEmail ? `write to ${b.contactEmail} straight away` : "reply to this email straight away";
  const html = layout(
    b,
    "If this wasn't you, tell us now",
    `<h1 style="font-size:24px;margin:0 0 12px;color:${C.maroon}">Your password was changed</h1>
<p style="margin:0">Hello ${esc(firstName(d.name))}, the password for your ${esc(b.siteName)} account was changed on ${esc(at)}. Any other devices that were logged in have been logged out.</p>
<p style="margin:12px 0 0">If this wasn't you, ${esc(help)}.</p>`,
  );
  const text = [
    `Hello ${firstName(d.name)},`,
    "",
    `The password for your ${b.siteName} account was changed on ${at}. Any other devices that were logged in have been logged out.`,
    `If this wasn't you, ${help}.`,
  ].join("\n");
  return { subject, html, text };
}

/** A calendar invite (.ics) for a booking, so guests can add the sitting to their diary. */
export function bookingIcs(b: Brand, d: BookingEmailData, now = new Date()): string {
  const stamp = (x: Date) => x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const textEsc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const host = b.appUrl.replace(/^https?:\/\//, "").replace(/[/:].*$/, "") || "localhost";
  const fold = (line: string) => (line.length <= 74 ? line : line.match(/.{1,74}/g)!.join("\r\n "));
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${textEsc(b.siteName)}//Bookings//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${d.reference}@${host}`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(d.startsAt)}`,
    `DTEND:${stamp(d.endsAt)}`,
    `SUMMARY:${textEsc(`${d.festivalTitle} (${d.sittingLabel})`)}`,
    `LOCATION:${textEsc(where(d))}`,
    `DESCRIPTION:${textEsc(`Booking ${d.reference}. Show this reference at the door. ${bookingUrl(b, d.reference)}`)}`,
    `URL:${bookingUrl(b, d.reference)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].map(fold).join("\r\n");
}
