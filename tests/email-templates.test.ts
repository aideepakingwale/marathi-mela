import { describe, expect, it } from "vitest";
import { bookingConfirmedEmail, bookingIcs, bookingRefundedEmail, esc, reminderEmail, waitlistEmail, type BookingEmailData, type Brand } from "../src/lib/email-templates";

const brand: Brand = { siteName: "Marathi Mela", siteNameMr: "मराठी खाद्य मेळा", contactEmail: "hello@example.co.uk", appUrl: "https://mela.example.co.uk" };

const data = (over: Partial<BookingEmailData> = {}): BookingEmailData => ({
  reference: "MM-ABC123",
  guestName: "Asha Patil",
  festivalTitle: "Gudi Padwa Mela",
  festivalTitleMr: "गुढीपाडवा मेळा",
  festivalSlug: "gudi-padwa-2027",
  sittingLabel: "Lunch",
  startsAt: new Date("2027-04-07T11:30:00Z"), // 12:30 London (BST)
  endsAt: new Date("2027-04-07T13:30:00Z"),
  venue: { name: "Hounslow Hall", addressLine1: "1 High St", city: "Hounslow", postcode: "TW3 1AA", mapUrl: null },
  lines: [{ quantity: 2, name: "Adult thali", totalPence: 5000 }, { quantity: 1, name: "Child thali", totalPence: 1200 }],
  discountPence: 500,
  offerName: "Early bird",
  pointsRedeemed: 0,
  pointsValuePence: 0,
  feePence: 0,
  totalPence: 5700,
  currency: "GBP",
  pointsEarned: 57,
  allergyNotes: null,
  dressCode: "Traditional welcome",
  instructions: "Parking at the back\nBring a shawl",
  cancellationPolicy: "Full refund up to 7 days before.",
  ...over,
});

describe("booking confirmed email", () => {
  it("has the reference, London time, receipt and instructions", () => {
    const m = bookingConfirmedEmail(brand, data());
    expect(m.subject).toContain("MM-ABC123");
    expect(m.html).toContain("12:30");
    expect(m.html).toContain("£57.00");
    expect(m.html).toContain("Early bird");
    expect(m.html).toContain("Parking at the back");
    expect(m.html).toContain("https://mela.example.co.uk/bookings/MM-ABC123");
    expect(m.text).toContain("Total paid: £57.00");
    expect(m.text).toContain("- Bring a shawl");
    expect(m.html).toContain("You're booked in, Asha");
  });

  it("escapes what guests and admins typed", () => {
    const m = bookingConfirmedEmail(brand, data({ allergyNotes: '<script>alert("x")</script>', guestName: "<b>Bob</b>" }));
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("&lt;script&gt;");
    expect(m.html).not.toContain("<b>Bob</b>");
  });

  it("leaves out empty sections", () => {
    const m = bookingConfirmedEmail(brand, data({ instructions: "", cancellationPolicy: null, discountPence: 0, pointsEarned: 0 }));
    expect(m.html).not.toContain("Before you come");
    expect(m.html).not.toContain("Cancelling");
    expect(m.html).not.toContain("Offer");
    expect(m.html).not.toContain("loyalty points");
  });
});

describe("other emails", () => {
  it("refund says how much and that points came back", () => {
    const m = bookingRefundedEmail(brand, data({ pointsRedeemed: 200 }));
    expect(m.subject).toContain("Refund");
    expect(m.text).toContain("£57.00");
    expect(m.text).toContain("200 loyalty points");
  });

  it("reminder names the venue", () => {
    expect(reminderEmail(brand, data()).html).toContain("Hounslow Hall");
  });

  it("waitlist links to the festival page", () => {
    const m = waitlistEmail(brand, { guestName: "Asha", festivalTitle: "Gudi Padwa Mela", festivalSlug: "gudi-padwa-2027", wants: "Non-veg seats", partySize: 3, startsAt: new Date("2027-04-07T11:30:00Z") });
    expect(m.html).toContain("https://mela.example.co.uk/festivals/gudi-padwa-2027");
    expect(m.text).toContain("party of 3");
    expect(m.text).toContain("non-veg seats");
  });
});

describe("calendar invite", () => {
  it("is a valid VEVENT in UTC with escaped text", () => {
    const ics = bookingIcs(brand, data({ venue: { name: "Hall; One", addressLine1: "1, High St", city: "Hounslow", postcode: "TW3 1AA" } }), new Date("2027-01-01T00:00:00Z"));
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART:20270407T113000Z");
    expect(ics).toContain("DTEND:20270407T133000Z");
    expect(ics).toContain("UID:MM-ABC123@mela.example.co.uk");
    expect(ics).toContain("Hall\\; One");
    expect(ics.split("\r\n").every((l) => l.length <= 75)).toBe(true);
  });
});

describe("esc", () => {
  it("escapes HTML special characters", () => {
    expect(esc(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});
