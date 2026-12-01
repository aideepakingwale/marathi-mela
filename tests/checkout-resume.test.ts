import { describe, expect, it } from "vitest";
import { canResume, resumeStep } from "../src/lib/checkout-resume";

describe("coming back to pay", () => {
  it("reuses a checkout that is still open, so nobody pays twice", () => {
    expect(resumeStep({ status: "open", payment_status: "unpaid", url: "https://checkout.stripe.com/x" })).toEqual({ kind: "reuse", url: "https://checkout.stripe.com/x" });
  });
  it("confirms a checkout that was paid but not yet heard about", () => {
    expect(resumeStep({ status: "complete", payment_status: "paid", url: null })).toEqual({ kind: "paid" });
  });
  it("waits for a payment that settles later", () => {
    expect(resumeStep({ status: "complete", payment_status: "unpaid", url: null })).toEqual({ kind: "waiting" });
  });
  it("starts a new checkout when the old one closed or can't be found", () => {
    expect(resumeStep({ status: "expired", payment_status: "unpaid", url: null })).toEqual({ kind: "new" });
    expect(resumeStep(null)).toEqual({ kind: "new" });
  });
  it("is only allowed while seats are still held", () => {
    const now = new Date("2027-01-01T12:00:00Z");
    expect(canResume({ status: "PENDING_PAYMENT", holdExpiresAt: new Date("2027-01-01T12:10:00Z") }, now)).toBe(true);
    expect(canResume({ status: "PENDING_PAYMENT", holdExpiresAt: new Date("2027-01-01T11:59:00Z") }, now)).toBe(false);
    expect(canResume({ status: "EXPIRED", holdExpiresAt: null }, now)).toBe(false);
  });
});
