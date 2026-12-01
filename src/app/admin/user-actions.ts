"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import type { FormState } from "@/lib/validation";

/** Grant or remove admin access. Admins can't demote themselves or the last remaining admin. */
export async function setRoleAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const role = form.get("role") === "ADMIN" ? "ADMIN" : "CUSTOMER";
  if (form.get("confirm") !== "on") return { message: "Tick the box to confirm." };
  const user = await db.user.findUnique({ where: { id }, select: { id: true, name: true, role: true } });
  if (!user) return { message: "User not found." };
  if (user.role === role) return { ok: true, message: "No change." };
  if (role === "CUSTOMER") {
    if (user.id === admin.id) return { message: "You can’t remove your own admin access. Ask another admin." };
    if ((await db.user.count({ where: { role: "ADMIN" } })) <= 1) return { message: "This is the last admin. Make someone else an admin first." };
  }
  await db.user.update({ where: { id }, data: { role } });
  await audit(admin.id, role === "ADMIN" ? "user.made_admin" : "user.admin_removed", "User", id);
  revalidatePath("/admin/users");
  return { ok: true, message: role === "ADMIN" ? `${user.name} is now an admin.` : `${user.name} is no longer an admin.` };
}
