"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { fieldErrors, waitlistSchema, type FormState } from "@/lib/validation";

/** Heart or un-heart a dish at a festival. */
export async function toggleDishInterestAction(form: FormData) {
  const user = await currentUser();
  if (!user) return;
  if (!(await rateLimit(`heart:${user.id}`, 120, 60_000))) return;
  const festivalMenuItemId = String(form.get("festivalMenuItemId") ?? "");
  const fmi = await db.festivalMenuItem.findUnique({ where: { id: festivalMenuItemId }, include: { festival: { select: { slug: true, status: true } } } });
  if (!fmi || fmi.festival.status !== "PUBLISHED") return;
  const existing = await db.dishInterest.findUnique({ where: { userId_festivalMenuItemId: { userId: user.id, festivalMenuItemId } } });
  if (existing) await db.dishInterest.delete({ where: { id: existing.id } });
  else await db.dishInterest.create({ data: { userId: user.id, festivalMenuItemId } });
  revalidatePath(`/festivals/${fmi.festival.slug}`);
}

/** Join the waitlist / register interest for a festival, an offering or a sitting. */
export async function joinWaitlistAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { message: "Please log in to register your interest." };
  if (!(await rateLimit(`waitlist:${user.id}`, 20, 10 * 60_000))) return { message: "Too many requests. Please wait a few minutes." };
  const parsed = waitlistSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const festival = await db.festival.findUnique({ where: { id: d.festivalId }, select: { slug: true, status: true, sittings: { select: { id: true } } } });
  if (!festival || festival.status !== "PUBLISHED") return { message: "This festival isn't taking interest right now." };
  if (d.sittingId && !festival.sittings.some((s) => s.id === d.sittingId)) return { message: "Choose a sitting from this festival." };
  const offering = d.offering ?? null;
  const existing = await db.festivalInterest.findFirst({ where: { festivalId: d.festivalId, userId: user.id, offering } });
  const data = { sittingId: d.sittingId ?? null, partySize: d.partySize, note: d.note ?? null, status: "WAITING" };
  if (existing) await db.festivalInterest.update({ where: { id: existing.id }, data });
  else await db.festivalInterest.create({ data: { ...data, festivalId: d.festivalId, userId: user.id, offering } });
  revalidatePath(`/festivals/${festival.slug}`);
  return { ok: true, message: "Thanks! You're on the list. We'll contact you if places come up." };
}
