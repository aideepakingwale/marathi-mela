import { describe, expect, it } from "vitest";
import { offerSchema } from "@/lib/validation";

const form = { name: "Diwali special", code: "", kind: "PERCENT", percent: "10", amount: "", festivalId: "", minSeats: "1", maxDiscount: "", validFrom: "", validUntil: "", bookBeforeDays: "", maxUses: "", maxUsesPerUser: "1" };

describe("offer form: minimum purchase", () => {
  it("blank means no minimum", () => {
    const r = offerSchema.safeParse({ ...form, minSubtotal: "" });
    expect(r.success && r.data.minSubtotal).toBe(0);
  });
  it("reads pounds as pence", () => {
    const r = offerSchema.safeParse({ ...form, minSubtotal: "50" });
    expect(r.success && r.data.minSubtotal).toBe(5000);
  });
  it("refuses nonsense", () => {
    expect(offerSchema.safeParse({ ...form, minSubtotal: "fifty" }).success).toBe(false);
  });
});
