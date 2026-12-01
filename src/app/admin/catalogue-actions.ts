"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { serializeAllergens } from "@/lib/allergens";
import { fieldErrors, ingredientSchema, menuItemSchema, recipeLineSchema, venueSchema, type FormState } from "@/lib/validation";

const obj = (form: FormData) => Object.fromEntries(form);

/* ---------- Venues ---------- */
export async function saveVenueAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const parsed = venueSchema.safeParse(obj(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const data = { ...parsed.data, addressLine2: parsed.data.addressLine2 ?? null, mapUrl: parsed.data.mapUrl ?? null, notes: parsed.data.notes ?? null };
  const venue = id ? await db.venue.update({ where: { id }, data }) : await db.venue.create({ data });
  await audit(admin.id, id ? "venue.updated" : "venue.created", "Venue", venue.id);
  revalidatePath("/admin/venues");
  if (!id) redirect(`/admin/venues/${venue.id}`);
  return { ok: true, message: "Venue saved." };
}

export async function deleteVenueAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  if ((await db.festival.count({ where: { venueId: id } })) === 0) {
    await db.venue.delete({ where: { id } });
    await audit(admin.id, "venue.deleted", "Venue", id);
  }
  redirect("/admin/venues");
}

/* ---------- Ingredients ---------- */
export async function saveIngredientAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const parsed = ingredientSchema.safeParse({ ...obj(form), allergens: form.getAll("allergens").map(String) });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const clash = await db.ingredient.findFirst({ where: { name: d.name, NOT: id ? { id } : undefined } });
  if (clash) return { errors: { name: "An ingredient with this name already exists" } };
  const data = { name: d.name, unit: d.unit, pricePence: d.price, allergens: serializeAllergens(d.allergens), supplier: d.supplier ?? null,
    packSize: d.packSize ?? null, packLabel: d.packLabel ?? null, reorderLevel: d.reorderLevel ?? null, active: d.active };
  const row = id ? await db.ingredient.update({ where: { id }, data }) : await db.ingredient.create({ data });
  await audit(admin.id, id ? "ingredient.updated" : "ingredient.created", "Ingredient", row.id, data);
  revalidatePath("/admin/ingredients");
  revalidatePath("/admin/menu");
  if (id) return { ok: true, message: "Ingredient saved. Dish costs and allergens update straight away." };
  return { ok: true, message: `Added ${row.name}.` };
}

export async function deleteIngredientAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  if ((await db.recipeLine.count({ where: { ingredientId: id } })) === 0) {
    await db.ingredient.delete({ where: { id } });
    await audit(admin.id, "ingredient.deleted", "Ingredient", id);
  } else {
    await db.ingredient.update({ where: { id }, data: { active: false } });
  }
  redirect("/admin/ingredients");
}

/* ---------- Menu items ---------- */
export async function saveMenuItemAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const parsed = menuItemSchema.safeParse(obj(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const clash = await db.menuItem.findFirst({ where: { name: d.name, NOT: id ? { id } : undefined } });
  if (clash) return { errors: { name: "A dish with this name already exists" } };
  const data = {
    name: d.name, nameMr: d.nameMr ?? null, description: d.description ?? null, category: d.category, diet: d.diet, spiceLevel: d.spiceLevel,
    portion: d.portion ?? null, defaultPricePence: d.defaultPrice, isGlutenFree: d.isGlutenFree, isJainOption: d.isJainOption,
    isFasting: d.isFasting, isHalal: d.isHalal, active: d.active,
  };
  const item = id ? await db.menuItem.update({ where: { id }, data }) : await db.menuItem.create({ data });
  await audit(admin.id, id ? "menu.updated" : "menu.created", "MenuItem", item.id);
  revalidatePath("/admin/menu");
  if (!id) redirect(`/admin/menu/${item.id}`);
  return { ok: true, message: "Dish saved." };
}

export async function deleteMenuItemAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  if ((await db.festivalMenuItem.count({ where: { menuItemId: id } })) === 0) {
    await db.menuItem.delete({ where: { id } });
    await audit(admin.id, "menu.deleted", "MenuItem", id);
  } else {
    await db.menuItem.update({ where: { id }, data: { active: false } });
  }
  redirect("/admin/menu");
}

export async function addRecipeLineAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const menuItemId = String(form.get("menuItemId"));
  const parsed = recipeLineSchema.safeParse(obj(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  await db.recipeLine.upsert({
    where: { menuItemId_ingredientId: { menuItemId, ingredientId: parsed.data.ingredientId } },
    update: { quantity: parsed.data.quantity },
    create: { menuItemId, ingredientId: parsed.data.ingredientId, quantity: parsed.data.quantity },
  });
  await audit(admin.id, "recipe.updated", "MenuItem", menuItemId, parsed.data);
  revalidatePath(`/admin/menu/${menuItemId}`);
  return { ok: true, message: "Recipe updated." };
}

export async function removeRecipeLineAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const line = await db.recipeLine.delete({ where: { id } });
  await audit(admin.id, "recipe.line_removed", "MenuItem", line.menuItemId);
  revalidatePath(`/admin/menu/${line.menuItemId}`);
}
