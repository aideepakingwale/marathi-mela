import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { appUrl } from "@/lib/payments";
import { saveUpload, type Owner } from "@/lib/media";
import { LIMITS, isSiteSlot } from "@/lib/media-types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Upload photos and videos for a dish or a festival. Admins only, same-origin only. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user || user.role !== "ADMIN") return Response.json({ error: "Not allowed" }, { status: 403 });
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(appUrl()).origin && origin !== new URL(req.url).origin) return Response.json({ error: "Bad origin" }, { status: 403 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "The upload was cut off or too large." }, { status: 400 });
  }
  const menuItemId = String(form.get("menuItemId") ?? "");
  const festivalId = String(form.get("festivalId") ?? "");
  const slot = String(form.get("slot") ?? "");
  const heroSlideId = String(form.get("heroSlideId") ?? "");
  let owner: Owner;
  if (menuItemId && (await db.menuItem.count({ where: { id: menuItemId } }))) owner = { menuItemId };
  else if (festivalId && (await db.festival.count({ where: { id: festivalId } }))) owner = { festivalId };
  else if (heroSlideId && (await db.heroSlide.count({ where: { id: heroSlideId } }))) owner = { heroSlideId };
  else if (isSiteSlot(slot)) owner = { slot };
  else return Response.json({ error: "Unknown dish or festival" }, { status: 400 });

  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return Response.json({ error: "Choose at least one file" }, { status: 400 });
  if (files.length > LIMITS.filesPerUpload) return Response.json({ error: `Upload up to ${LIMITS.filesPerUpload} files at a time` }, { status: 400 });

  const results = [];
  for (const f of files) results.push(await saveUpload(f, owner)); // one at a time keeps memory use flat
  const saved = results.filter((r) => r.ok).length;
  const [entity, entityId] = "menuItemId" in owner ? ["MenuItem", owner.menuItemId] : "festivalId" in owner ? ["Festival", owner.festivalId]
    : "heroSlideId" in owner ? ["HeroSlide", owner.heroSlideId] : ["SitePhoto", owner.slot];
  await audit(user.id, "media.uploaded", entity, entityId, { saved, failed: results.length - saved });

  if ("menuItemId" in owner) revalidatePath(`/admin/menu/${owner.menuItemId}`);
  else if ("festivalId" in owner) revalidatePath(`/admin/festivals/${owner.festivalId}`);
  else if ("heroSlideId" in owner) revalidatePath(`/admin/slides/${owner.heroSlideId}`);
  else revalidatePath("/admin/site-photos");
  revalidatePath("/festivals", "layout");
  revalidatePath("/");
  return Response.json({ saved, errors: results.filter((r) => !r.ok) });
}
