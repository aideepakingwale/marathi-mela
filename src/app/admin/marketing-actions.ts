"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { expiryDate } from "@/lib/loyalty-math";
import { getScheme } from "@/lib/loyalty";
import { fieldErrors, loyaltySchemeSchema, loyaltyTierSchema, offerSchema, pointsAdjustSchema, type FormState } from "@/lib/validation";

/* ---------- Offer designer ---------- */
export async function saveOfferAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const parsed = offerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (d.code) {
    const clash = await db.offer.findFirst({ where: { code: d.code, NOT: id ? { id } : undefined } });
    if (clash) return { errors: { code: "Another offer already uses this code" } };
  }
  const data = {
    name: d.name, description: d.description ?? null, code: d.code ?? null, kind: d.kind,
    value: d.kind === "PERCENT" ? d.percent! : d.amount!,
    festivalId: d.festivalId ?? null, minSeats: d.minSeats, minSubtotalPence: d.minSubtotal, maxDiscountPence: d.maxDiscount ?? null,
    validFrom: d.validFrom ?? null, validUntil: d.validUntil ?? null, bookBeforeDays: d.bookBeforeDays ?? null,
    newCustomersOnly: d.newCustomersOnly, maxUses: d.maxUses ?? null, maxUsesPerUser: d.maxUsesPerUser, active: d.active,
  };
  const offer = id ? await db.offer.update({ where: { id }, data }) : await db.offer.create({ data });
  await audit(admin.id, id ? "offer.updated" : "offer.created", "Offer", offer.id, data);
  revalidatePath("/admin/offers");
  if (!id) redirect(`/admin/offers/${offer.id}`);
  return { ok: true, message: "Offer saved." };
}

export async function toggleOfferAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const o = await db.offer.findUniqueOrThrow({ where: { id } });
  await db.offer.update({ where: { id }, data: { active: !o.active } });
  await audit(admin.id, o.active ? "offer.paused" : "offer.resumed", "Offer", id);
  revalidatePath("/admin/offers");
}

/* ---------- Loyalty scheme designer ---------- */
export async function saveLoyaltySchemeAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = loyaltySchemeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const { pointValue, ...d } = parsed.data;
  await getScheme();
  await db.loyaltyScheme.update({ where: { id: 1 }, data: { ...d, nameMr: d.nameMr ?? null, pointValuePence: pointValue } });
  await audit(admin.id, "loyalty.scheme_updated", "LoyaltyScheme", "1", parsed.data);
  revalidatePath("/admin/loyalty");
  return { ok: true, message: d.enabled ? "Saved. The scheme is live for all customers." : "Saved. The scheme is switched off." };
}

export async function saveTierAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const parsed = loyaltyTierSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const data = { ...parsed.data, perks: parsed.data.perks ?? null };
  if (id) await db.loyaltyTier.update({ where: { id }, data });
  else await db.loyaltyTier.create({ data });
  await audit(admin.id, id ? "loyalty.tier_updated" : "loyalty.tier_created", "LoyaltyTier", id || null, data);
  revalidatePath("/admin/loyalty");
  return { ok: true, message: "Tier saved." };
}

export async function deleteTierAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  await db.loyaltyTier.delete({ where: { id } });
  await audit(admin.id, "loyalty.tier_deleted", "LoyaltyTier", id);
  revalidatePath("/admin/loyalty");
}

export async function adjustPointsAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = pointsAdjustSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (!user) return { errors: { email: "No customer with this email" } };
  const scheme = await getScheme();
  await db.loyaltyEntry.create({
    data: { userId: user.id, points: parsed.data.points, kind: "ADJUST", note: `${parsed.data.note} (by ${admin.name})`, expiresAt: parsed.data.points > 0 ? expiryDate(scheme) : null },
  });
  await audit(admin.id, "loyalty.adjusted", "User", user.id, parsed.data);
  revalidatePath("/admin/loyalty");
  return { ok: true, message: `${parsed.data.points > 0 ? "Added" : "Removed"} ${Math.abs(parsed.data.points)} points for ${user.name}.` };
}
