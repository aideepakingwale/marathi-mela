import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));
import { DEFAULTS, SECTIONS, lines, type SectionKey } from "@/lib/site-content";

describe("site content", () => {
  it("every default section passes its own rules", () => {
    for (const key of Object.keys(SECTIONS) as SectionKey[]) {
      const r = SECTIONS[key].safeParse(DEFAULTS[key]);
      expect(r.success, `${key}: ${r.success ? "" : JSON.stringify(r.error.issues[0])}`).toBe(true);
    }
  });

  it("refuses outside links where only site links are allowed", () => {
    const ok = SECTIONS.general.safeParse({ ...DEFAULTS.general, announcementHref: "/festivals" });
    const bad = SECTIONS.general.safeParse({ ...DEFAULTS.general, announcementHref: "javascript:alert(1)" });
    const protoRelative = SECTIONS.general.safeParse({ ...DEFAULTS.general, announcementHref: "//evil.example" });
    expect(ok.success).toBe(true);
    expect(bad.success).toBe(false);
    expect(protoRelative.success).toBe(false);
  });

  it("only accepts https social links", () => {
    expect(SECTIONS.general.safeParse({ ...DEFAULTS.general, instagram: "http://instagram.com/x" }).success).toBe(false);
    expect(SECTIONS.general.safeParse({ ...DEFAULTS.general, instagram: "https://instagram.com/x" }).success).toBe(true);
  });

  it("keeps the slider interval within 4 to 15 seconds", () => {
    expect(SECTIONS.carousel.safeParse({ ...DEFAULTS.carousel, intervalSeconds: 2 }).success).toBe(false);
    expect(SECTIONS.carousel.safeParse({ ...DEFAULTS.carousel, intervalSeconds: 9 }).success).toBe(true);
  });

  it("splits multi-line fields", () => {
    expect(lines(" Puri \n\n  Kheer\r\nChaat ")).toEqual(["Puri", "Kheer", "Chaat"]);
  });
});
