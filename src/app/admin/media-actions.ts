"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { deleteMediaFile } from "@/lib/media";

type Owned = { menuItemId: string | null; festivalId: string | null; heroSlideId: string | null; slot: string | null };

async function refresh(m: Owned) {
  if (m.slot) revalidatePath("/admin/site-photos");
  if (m.heroSlideId) revalidatePath(`/admin/slides/${m.heroSlideId}`);
  if (m.menuItemId) revalidatePath(`/admin/menu/${m.menuItemId}`);
  if (m.festivalId) revalidatePath(`/admin/festivals/${m.festivalId}`);
  revalidatePath("/festivals", "layout");
  revalidatePath("/");
}
const ownerWhere = (m: Owned) =>
  m.menuItemId ? { menuItemId: m.menuItemId } : m.festivalId ? { festivalId: m.festivalId } : m.heroSlideId ? { heroSlideId: m.heroSlideId } : { slot: m.slot };

export async function updateMediaTextAction(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id"));
  const clean = (k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max) || null;
  const m = await db.mediaAsset.update({ where: { id }, data: { alt: clean("alt", 160), caption: clean("caption", 200), credit: clean("credit", 200) } });
  await refresh(m);
}

export async function setCoverAction(form: FormData) {
  const admin = await requireAdmin();
  const m = await db.mediaAsset.findUniqueOrThrow({ where: { id: String(form.get("id")) } });
  if (m.kind !== "IMAGE") return;
  await db.$transaction([
    db.mediaAsset.updateMany({ where: ownerWhere(m), data: { isCover: false } }),
    db.mediaAsset.update({ where: { id: m.id }, data: { isCover: true } }),
  ]);
  await audit(admin.id, "media.cover", "MediaAsset", m.id);
  await refresh(m);
}

export async function moveMediaAction(form: FormData) {
  await requireAdmin();
  const m = await db.mediaAsset.findUniqueOrThrow({ where: { id: String(form.get("id")) } });
  const dir = form.get("dir") === "up" ? -1 : 1;
  const list = await db.mediaAsset.findMany({ where: ownerWhere(m), orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const i = list.findIndex((x) => x.id === m.id);
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await db.$transaction(list.map((x, k) => db.mediaAsset.update({ where: { id: x.id }, data: { sortOrder: k } })));
  await refresh(m);
}

export async function deleteMediaAction(form: FormData) {
  const admin = await requireAdmin();
  const m = await db.mediaAsset.delete({ where: { id: String(form.get("id")) } });
  await deleteMediaFile(m.fileName);
  if (m.isCover) {
    const next = await db.mediaAsset.findFirst({ where: { ...ownerWhere(m), kind: "IMAGE" }, orderBy: { sortOrder: "asc" } });
    if (next) await db.mediaAsset.update({ where: { id: next.id }, data: { isCover: true } });
  }
  await audit(admin.id, "media.deleted", "MediaAsset", m.id, { fileName: m.fileName });
  await refresh(m);
}
