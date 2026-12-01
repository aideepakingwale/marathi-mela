"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { festivalMenuItemSchema, festivalSchema, fieldErrors, sittingSchema, ticketTypeSchema, type FormState } from "@/lib/validation";

const obj = (form: FormData) => Object.fromEntries(form);
const refresh = (festivalId: string) => {
  revalidatePath(`/admin/festivals/${festivalId}`);
  revalidatePath("/admin/festivals");
  revalidatePath("/festivals");
  revalidatePath("/");
};

export async function saveFestivalAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const parsed = festivalSchema.safeParse(obj(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const d = parsed.data;

  const clash = await db.festival.findFirst({ where: { slug: d.slug, NOT: id ? { id } : undefined } });
  if (clash) return { errors: { slug: "Another festival already uses this web address" } };
  const venue = await db.venue.findUnique({ where: { id: d.venueId } });
  if (!venue) return { errors: { venueId: "Choose a venue" } };

  if (d.status === "PUBLISHED") {
    const f = id ? await db.festival.findUnique({ where: { id }, include: { _count: { select: { sittings: true, ticketTypes: true, menuItems: true } } } }) : null;
    if (!f || !f._count.sittings || !f._count.ticketTypes || !f._count.menuItems)
      return { message: "Add at least one sitting, one ticket type and one menu item before publishing. Save as a draft first." };
    const nonVeg = await db.festivalMenuItem.count({ where: { festivalId: id, menuItem: { diet: { in: ["NONVEG", "EGG"] } } } });
    if (nonVeg && !venue.meatAllowed) return { message: `${venue.name} doesn't allow meat, but this menu has non-veg dishes.` };
  }

  const data = {
    ...d,
    titleMr: d.titleMr ?? null, tagline: d.tagline ?? null, theme: d.theme ?? null, dressCode: d.dressCode ?? null,
    cancellationPolicy: d.cancellationPolicy ?? null, bookingOpensAt: d.bookingOpensAt ?? null, bookingClosesAt: d.bookingClosesAt ?? null,
    terms: d.terms ?? null, instructions: d.instructions ?? null,
  };
  const festival = id ? await db.festival.update({ where: { id }, data }) : await db.festival.create({ data });
  await audit(admin.id, id ? "festival.updated" : "festival.created", "Festival", festival.id, { status: festival.status });
  refresh(festival.id);
  if (!id) redirect(`/admin/festivals/${festival.id}?created=1`);
  return { ok: true, message: d.status === "PUBLISHED" ? "Saved. The festival is live on the website." : "Saved." };
}

export async function addSittingAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const festivalId = String(form.get("festivalId"));
  const parsed = sittingSchema.safeParse(obj(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const f = await db.festival.findUniqueOrThrow({ where: { id: festivalId }, include: { venue: true } });
  if (parsed.data.capacity > f.venue.capacity) return { errors: { capacity: `The venue holds ${f.venue.capacity}` } };
  if (parsed.data.startsAt < f.startsAt || parsed.data.endsAt > f.endsAt) return { errors: { startsAt: "The sitting must be within the festival's start and end times" } };
  await db.sitting.create({ data: { ...parsed.data, festivalId } });
  await audit(admin.id, "sitting.created", "Festival", festivalId, parsed.data);
  refresh(festivalId);
  return { ok: true, message: "Sitting added." };
}

export async function updateSittingCapacityAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const capacity = Math.max(0, Math.min(2000, Number(form.get("capacity")) || 0));
  const s = await db.sitting.update({ where: { id }, data: { capacity } });
  await audit(admin.id, "sitting.capacity", "Festival", s.festivalId, { id, capacity });
  refresh(s.festivalId);
}

export async function deleteSittingAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const s = await db.sitting.findUniqueOrThrow({ where: { id } });
  if ((await db.booking.count({ where: { sittingId: id } })) === 0) {
    await db.sitting.delete({ where: { id } });
    await audit(admin.id, "sitting.deleted", "Festival", s.festivalId, { id });
  }
  refresh(s.festivalId);
}

export async function addTicketTypeAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const festivalId = String(form.get("festivalId"));
  const parsed = ticketTypeSchema.safeParse(obj(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const { price, ...rest } = parsed.data;
  await db.ticketType.create({ data: { ...rest, description: rest.description ?? null, offering: rest.offering ?? null, capacity: rest.capacity ?? null, pricePence: price, festivalId } });
  await audit(admin.id, "ticket.created", "Festival", festivalId, parsed.data);
  refresh(festivalId);
  return { ok: true, message: "Ticket added." };
}

export async function toggleTicketTypeAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const t = await db.ticketType.findUniqueOrThrow({ where: { id } });
  await db.ticketType.update({ where: { id }, data: { active: !t.active } });
  await audit(admin.id, t.active ? "ticket.disabled" : "ticket.enabled", "Festival", t.festivalId, { id });
  refresh(t.festivalId);
}

export async function updateTicketCapacityAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const raw = String(form.get("capacity") ?? "").trim();
  const capacity = raw === "" ? null : Math.max(0, Math.min(5000, Math.floor(Number(raw)) || 0));
  const t = await db.ticketType.update({ where: { id }, data: { capacity } });
  await audit(admin.id, "ticket.capacity", "Festival", t.festivalId, { id, capacity });
  refresh(t.festivalId);
}

export async function updateWaitlistStatusAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const status = String(form.get("status"));
  if (!["WAITING", "CONTACTED", "BOOKED", "CLOSED"].includes(status)) return;
  const w = await db.festivalInterest.update({ where: { id }, data: { status } });
  await audit(admin.id, "waitlist.status", "Festival", w.festivalId, { id, status });
  revalidatePath("/admin/waitlist");
}

export async function deleteTicketTypeAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const t = await db.ticketType.findUniqueOrThrow({ where: { id } });
  if ((await db.bookingLine.count({ where: { ticketTypeId: id } })) === 0) {
    await db.ticketType.delete({ where: { id } });
    await audit(admin.id, "ticket.deleted", "Festival", t.festivalId, { id });
  }
  refresh(t.festivalId);
}

export async function addFestivalMenuItemAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const festivalId = String(form.get("festivalId"));
  const parsed = festivalMenuItemSchema.safeParse(obj(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (!d.included && d.price === undefined && d.section !== "NONVEG") return { errors: { price: "Enter a price for dishes that aren't included in the ticket" } };
  await db.festivalMenuItem.upsert({
    where: { festivalId_menuItemId: { festivalId, menuItemId: d.menuItemId } },
    update: { section: d.section, included: d.included, pricePence: d.price ?? null, portionsPerGuest: d.portionsPerGuest, sortOrder: d.sortOrder },
    create: { festivalId, menuItemId: d.menuItemId, section: d.section, included: d.included, pricePence: d.price ?? null, portionsPerGuest: d.portionsPerGuest, sortOrder: d.sortOrder },
  });
  await audit(admin.id, "festival.menu_set", "Festival", festivalId, d);
  refresh(festivalId);
  return { ok: true, message: "Menu updated." };
}

export async function removeFestivalMenuItemAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const row = await db.festivalMenuItem.delete({ where: { id } });
  await audit(admin.id, "festival.menu_removed", "Festival", row.festivalId, { menuItemId: row.menuItemId });
  refresh(row.festivalId);
}
