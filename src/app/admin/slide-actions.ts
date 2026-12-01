"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { deleteMediaFile } from "@/lib/media";
import { fieldErrors, heroSlideSchema, type FormState } from "@/lib/validation";

const refresh = (id?: string) => {
  revalidatePath("/admin/slides");
  if (id) revalidatePath(`/admin/slides/${id}`);
  revalidatePath("/");
};

export async function saveSlideAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const parsed = heroSlideSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if ((d.ctaLabel && !d.ctaHref && !d.festivalId) || (d.ctaHref && !d.ctaLabel)) return { errors: { ctaHref: "Give the first button both a label and a link" } };
  if ((d.cta2Label && !d.cta2Href) || (d.cta2Href && !d.cta2Label)) return { errors: { cta2Href: "Give the second button both a label and a link" } };
  if (d.festivalId && !(await db.festival.count({ where: { id: d.festivalId } }))) return { errors: { festivalId: "Choose a festival" } };

  const data = {
    eyebrow: d.eyebrow ?? null, title: d.title, subtitle: d.subtitle ?? null, points: d.points ?? null,
    ctaLabel: d.ctaLabel ?? null, ctaHref: d.ctaHref ?? null, cta2Label: d.cta2Label ?? null, cta2Href: d.cta2Href ?? null,
    theme: d.theme, badge: d.badge ?? null, festivalId: d.festivalId ?? null, active: d.active, sortOrder: d.sortOrder,
  };
  const slide = id ? await db.heroSlide.update({ where: { id }, data }) : await db.heroSlide.create({ data });
  await audit(admin.id, id ? "slide.updated" : "slide.created", "HeroSlide", slide.id);
  refresh(slide.id);
  if (!id) redirect(`/admin/slides/${slide.id}?created=1`);
  return { ok: true, message: "Slide saved." };
}

export async function toggleSlideAction(form: FormData) {
  const admin = await requireAdmin();
  const s = await db.heroSlide.findUniqueOrThrow({ where: { id: String(form.get("id")) } });
  await db.heroSlide.update({ where: { id: s.id }, data: { active: !s.active } });
  await audit(admin.id, s.active ? "slide.hidden" : "slide.shown", "HeroSlide", s.id);
  refresh(s.id);
}

export async function moveSlideAction(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id"));
  const dir = form.get("dir") === "up" ? -1 : 1;
  const list = await db.heroSlide.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await db.$transaction(list.map((x, k) => db.heroSlide.update({ where: { id: x.id }, data: { sortOrder: k } })));
  refresh();
}

export async function deleteSlideAction(form: FormData) {
  const admin = await requireAdmin();
  const id = String(form.get("id"));
  const media = await db.mediaAsset.findMany({ where: { heroSlideId: id }, select: { fileName: true } });
  await db.heroSlide.delete({ where: { id } });
  for (const m of media) await deleteMediaFile(m.fileName);
  await audit(admin.id, "slide.deleted", "HeroSlide", id);
  refresh();
  redirect("/admin/slides");
}
