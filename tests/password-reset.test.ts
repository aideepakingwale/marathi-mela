import { describe, expect, it } from "vitest";
import { hashResetToken, newResetToken, resetUrl } from "../src/lib/reset-token";
import { passwordChangedEmail, passwordResetEmail, type Brand } from "../src/lib/email-templates";
import { resetPasswordSchema } from "../src/lib/validation";

const brand: Brand = { siteName: "Marathi Mela", siteNameMr: "", contactEmail: "hello@example.co.uk", appUrl: "https://mela.example.co.uk" };

describe("reset tokens", () => {
  it("are long, random and URL-safe", () => {
    const a = newResetToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newResetToken()).not.toBe(a);
  });
  it("are stored only as a hash", () => {
    const t = newResetToken();
    expect(hashResetToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashResetToken(t)).not.toContain(t);
    expect(hashResetToken(t)).toBe(hashResetToken(t));
  });
  it("go in a link to the reset page", () => {
    expect(resetUrl("https://x.co.uk", "abc_-1")).toBe("https://x.co.uk/reset-password?token=abc_-1");
  });
});

describe("password emails", () => {
  it("reset email has the link and how long it lasts", () => {
    const m = passwordResetEmail(brand, { name: "Asha Patil", url: "https://mela.example.co.uk/reset-password?token=T0K", minutes: 60 });
    expect(m.html).toContain("reset-password?token=T0K");
    expect(m.text).toContain("reset-password?token=T0K");
    expect(m.text).toContain("60 minutes");
    expect(m.text.split("\n").length).toBeGreaterThan(3);
  });
  it("changed email says what to do if it wasn't them", () => {
    const m = passwordChangedEmail(brand, { name: "Asha", when: new Date("2027-01-05T10:00:00Z") });
    expect(m.text).toContain("hello@example.co.uk");
    expect(m.text).toContain("logged out");
  });
});

describe("new password form", () => {
  const token = "x".repeat(43);
  it("needs 10 characters and a match", () => {
    expect(resetPasswordSchema.safeParse({ token, password: "short", confirm: "short" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token, password: "longenough1", confirm: "different11" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token, password: "longenough1", confirm: "longenough1" }).success).toBe(true);
  });
});
