"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { DEFAULTS, SECTIONS, type SectionKey } from "@/lib/site-content";
import type { FormState } from "@/lib/validation";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const bool = (f: FormData, k: string) => f.get(k) === "on";

/** Rows posted as prefix.0.field, prefix.1.field, ...; rows left completely blank are dropped. */
function rows<T extends string>(f: FormData, prefix: string, fields: readonly T[], max: number) {
  const out: Record<T, string>[] = [];
  for (let i = 0; i < max; i++) {
    const row = Object.fromEntries(fields.map((k) => [k, str(f, `${prefix}.${i}.${k}`)])) as Record<T, string>;
    if (fields.some((k) => row[k])) out.push(row);
  }
  return out;
}

const READERS: { [K in SectionKey]: (f: FormData) => unknown } = {
  general: (f) => ({
    siteName: str(f, "siteName"), siteNameMr: str(f, "siteNameMr"), taglineMr: str(f, "taglineMr"), tagline: str(f, "tagline"),
    metaDescription: str(f, "metaDescription"), announcementOn: bool(f, "announcementOn"), announcement: str(f, "announcement"),
    announcementHref: str(f, "announcementHref"), footerAbout: str(f, "footerAbout"), footerNote: str(f, "footerNote"),
    contactEmail: str(f, "contactEmail"), whatsapp: str(f, "whatsapp"), instagram: str(f, "instagram"), facebook: str(f, "facebook"),
  }),
  home: (f) => ({
    show: Object.fromEntries(Object.keys(DEFAULTS.home.show).map((k) => [k, bool(f, `show.${k}`)])),
    festivalsEyebrow: str(f, "festivalsEyebrow"), festivalsTitle: str(f, "festivalsTitle"),
    cookEyebrow: str(f, "cookEyebrow"), cookTitle: str(f, "cookTitle"), cookText: str(f, "cookText"),
    expectEyebrow: str(f, "expectEyebrow"), expectTitle: str(f, "expectTitle"),
    expect: rows(f, "expect", ["icon", "title", "mr", "text"] as const, 8),
    kitchenEyebrow: str(f, "kitchenEyebrow"), kitchenTitle: str(f, "kitchenTitle"),
    menuEyebrow: str(f, "menuEyebrow"), menuTitle: str(f, "menuTitle"), menuIntro: str(f, "menuIntro"),
    howTitle: str(f, "howTitle"), how: rows(f, "how", ["title", "text"] as const, 6),
    faqTitle: str(f, "faqTitle"), faq: rows(f, "faq", ["q", "a"] as const, 20),
    ctaTitle: str(f, "ctaTitle"), ctaText: str(f, "ctaText"), ctaLabel: str(f, "ctaLabel"), ctaHref: str(f, "ctaHref"),
  }),
  carousel: (f) => ({
    autoplay: bool(f, "autoplay"), intervalSeconds: Number(str(f, "intervalSeconds")) || 0,
    showThumbnails: bool(f, "showThumbnails"), showCounter: bool(f, "showCounter"),
  }),
  ourCook: (f) => ({
    enabled: bool(f, "enabled"), name: str(f, "name"), eyebrowMr: str(f, "eyebrowMr"), role: str(f, "role"), intro: str(f, "intro"),
    storyEyebrowMr: str(f, "storyEyebrowMr"), storyTitle: str(f, "storyTitle"), story: str(f, "story"),
    stats: rows(f, "stats", ["big", "small"] as const, 4),
    bigMenuTitle: str(f, "bigMenuTitle"), bigMenu: str(f, "bigMenu"),
    brandName: str(f, "brandName"), brandNameMr: str(f, "brandNameMr"), brandTagline: str(f, "brandTagline"), brandText: str(f, "brandText"),
    cuisinesTitle: str(f, "cuisinesTitle"), cuisines: rows(f, "cuisines", ["en", "mr", "text"] as const, 8),
    strengths: str(f, "strengths"), credentials: rows(f, "credentials", ["label", "value"] as const, 4),
    portfolioTitle: str(f, "portfolioTitle"), portfolioIntro: str(f, "portfolioIntro"),
    ctaTitle: str(f, "ctaTitle"), ctaText: str(f, "ctaText"),
  }),
  legal: (f) => ({ terms: str(f, "terms"), privacy: str(f, "privacy") }),
};

export async function saveContentAction(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const key = String(form.get("section")) as SectionKey;
  if (!(key in SECTIONS)) return { message: "Unknown section" };
  const parsed = SECTIONS[key].safeParse(READERS[key](form));
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) {
      const k = i.path.join(".") || "_form";
      if (!errors[k]) errors[k] = i.message;
    }
    return { errors };
  }
  const value = JSON.stringify(parsed.data);
  await db.siteContent.upsert({ where: { key }, update: { value, updatedById: admin.id }, create: { key, value, updatedById: admin.id } });
  await audit(admin.id, "content.updated", "SiteContent", key);
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved. The site shows the new content now." };
}

/** Puts a section back to its original text. */
export async function resetContentAction(form: FormData) {
  const admin = await requireAdmin();
  const key = String(form.get("section")) as SectionKey;
  if (!(key in SECTIONS) || form.get("confirm") !== "on") return;
  await db.siteContent.deleteMany({ where: { key } });
  await audit(admin.id, "content.reset", "SiteContent", key);
  revalidatePath("/", "layout");
}
