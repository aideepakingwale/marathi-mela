import "server-only";
import { db } from "./db";
import { seatsTaken, soldByTicket } from "./pricing";
import { dishAllergens } from "./allergens";
import { mediaUrl, type SiteSlot } from "./media-types";

const MEDIA_ORDER = [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }];
const mediaSelect = { id: true, kind: true, fileName: true, alt: true, caption: true, credit: true, isCover: true } as const;
type MediaRow = { id: string; kind: string; fileName: string; alt: string | null; caption: string | null; credit: string | null; isCover: boolean };

/** Gallery items with the cover photo first. */
export function toGallery(media: MediaRow[]) {
  return [...media]
    .sort((a, b) => Number(b.isCover) - Number(a.isCover))
    .map((m) => ({ id: m.id, kind: m.kind, url: mediaUrl(m.fileName), alt: m.alt, caption: m.caption, credit: m.credit }));
}

/** Published festivals that haven't finished, with seats left per sitting and the lowest ticket price. */
export async function upcomingFestivals(limit = 12) {
  const festivals = await db.festival.findMany({
    where: { status: "PUBLISHED", endsAt: { gt: new Date() } },
    orderBy: { startsAt: "asc" },
    take: limit,
    include: {
      venue: true,
      media: { where: { kind: "IMAGE" }, orderBy: [{ isCover: "desc" }, ...MEDIA_ORDER], take: 1, select: mediaSelect },
      ticketTypes: { where: { active: true, kind: "ADMISSION" }, orderBy: { pricePence: "asc" } },
      sittings: { include: { bookings: { where: { status: { in: ["CONFIRMED", "PENDING_PAYMENT"] } }, select: { seats: true, status: true, holdExpiresAt: true } } } },
    },
  });
  return festivals.map((f) => {
    const capacity = f.sittings.reduce((s, x) => s + x.capacity, 0);
    const taken = f.sittings.reduce((s, x) => s + seatsTaken(x.bookings), 0);
    return { ...f, cover: toGallery(f.media)[0] ?? null, seatsLeft: Math.max(0, capacity - taken), capacity, fromPence: f.ticketTypes.find((t) => t.pricePence > 0)?.pricePence ?? null };
  });
}

export async function festivalBySlug(slug: string, includeDrafts = false, userId?: string | null) {
  const f = await db.festival.findUnique({
    where: { slug },
    include: {
      venue: true,
      media: { orderBy: MEDIA_ORDER, select: mediaSelect },
      ticketTypes: {
        where: { active: true },
        orderBy: [{ sortOrder: "asc" }, { pricePence: "desc" }],
        include: { bookingLines: { where: { booking: { status: { in: ["CONFIRMED", "PENDING_PAYMENT"] } } }, select: { ticketTypeId: true, quantity: true, booking: { select: { status: true, holdExpiresAt: true } } } } },
      },
      interests: userId ? { where: { userId }, select: { offering: true } } : false,
      sittings: {
        orderBy: { startsAt: "asc" },
        include: { bookings: { where: { status: { in: ["CONFIRMED", "PENDING_PAYMENT"] } }, select: { seats: true, status: true, holdExpiresAt: true } } },
      },
      menuItems: {
        orderBy: [{ section: "asc" }, { sortOrder: "asc" }],
        include: {
          menuItem: { include: { recipeLines: { include: { ingredient: { select: { allergens: true } } } }, media: { orderBy: MEDIA_ORDER, select: mediaSelect } } },
          _count: { select: { interests: true } },
          interests: userId ? { where: { userId }, select: { id: true } } : false,
        },
      },
    },
  });
  if (!f || (!includeDrafts && f.status !== "PUBLISHED" && f.status !== "COMPLETED")) return null;
  return {
    ...f,
    ticketTypes: f.ticketTypes.map(({ bookingLines, ...t }) => {
      const sold = soldByTicket(bookingLines).get(t.id) ?? 0;
      return { ...t, sold, left: t.capacity === null ? null : Math.max(0, t.capacity - sold) };
    }),
    gallery: toGallery(f.media),
    myWaitlist: (f.interests ?? []).map((i) => i.offering ?? "ANY"),
    sittings: f.sittings.map(({ bookings, ...s }) => ({ ...s, seatsLeft: Math.max(0, s.capacity - seatsTaken(bookings)) })),
    menuItems: f.menuItems.map(({ interests, _count, ...fm }) => ({
      ...fm,
      interestCount: _count.interests,
      iAmInterested: !!interests?.length,
      allergens: dishAllergens(fm.menuItem.recipeLines.map((r) => r.ingredient.allergens)),
      gallery: toGallery(fm.menuItem.media),
    })),
  };
}

export async function menuHighlights() {
  return db.menuItem.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    include: { media: { orderBy: MEDIA_ORDER, select: mediaSelect } },
  }).then((list) => {
    // Dishes with real photos first, then the house favourites.
    const favourites = ["Misal pav", "Puran poli", "Bharli vangi", "Tambda rassa (mutton)", "Solkadhi", "Thalipeeth"];
    const score = (d: { name: string; media: unknown[] }) => (d.media.length ? 2 : 0) + (favourites.includes(d.name) ? 1 : 0);
    // Skip a dish whose cover photo is already shown (misal and solkadhi share one photo).
    const seen = new Set<string>();
    return list.sort((x, y) => score(y) - score(x))
      .map((d) => ({ ...d, gallery: toGallery(d.media) }))
      .filter((d) => {
        const key = d.media.find((m) => m.isCover)?.fileName;
        if (!key) return true;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 6);
  });
}

export type SitePhoto = ReturnType<typeof toGallery>[number];

/** Site-wide photos by slot, cover first. Empty slots fall back to the drawings. */
export async function sitePhotos(): Promise<Record<SiteSlot, SitePhoto[]>> {
  const rows = await db.mediaAsset.findMany({ where: { slot: { not: null } }, orderBy: MEDIA_ORDER, select: { ...mediaSelect, slot: true } });
  const out = { HERO: [], NAUVARI: [], PAITHANI: [], PHETA: [], ATMOSPHERE: [], PORTFOLIO: [], BRAND: [] } as Record<SiteSlot, SitePhoto[]>;
  for (const key of Object.keys(out) as SiteSlot[]) out[key] = toGallery(rows.filter((r) => r.slot === key));
  return out;
}

export type SlideView = {
  id: string; theme: string; badge: string | null; eyebrow: string | null; title: { text: string; accent: boolean }[]; subtitle: string | null;
  points: string[]; ctas: { label: string; href: string }[];
  dishes: { id: string; url: string; alt: string; caption: string | null }[];
};

/** "Cooked at *home*" -> [{ "Cooked at ", plain }, { "home", accent }] */
export function splitAccent(title: string) {
  return title.split(/(\*[^*]+\*)/).filter(Boolean).map((t) => (t.startsWith("*") && t.endsWith("*") ? { text: t.slice(1, -1), accent: true } : { text: t, accent: false }));
}

/** Active home slides, with festival details filled in for linked slides. */
export async function homeSlides(): Promise<SlideView[]> {
  const slides = await db.heroSlide.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: {
      media: { where: { kind: "IMAGE" }, orderBy: [{ isCover: "desc" }, ...MEDIA_ORDER], take: 4, select: mediaSelect },
      festival: { select: { slug: true, titleMr: true, startsAt: true, endsAt: true, status: true, venue: { select: { name: true } } } },
    },
  });
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", day: "numeric", month: "long" });
  return slides.map((s) => {
    const f = s.festival && s.festival.status === "PUBLISHED" && s.festival.endsAt > new Date() ? s.festival : null;
    const ctas: { label: string; href: string }[] = [];
    if (f) ctas.push({ label: s.ctaLabel || "Book seats", href: `/festivals/${f.slug}` });
    else if (s.ctaLabel && s.ctaHref) ctas.push({ label: s.ctaLabel, href: s.ctaHref });
    if (s.cta2Label && s.cta2Href) ctas.push({ label: s.cta2Label, href: s.cta2Href });
    return {
      id: s.id,
      theme: s.theme,
      badge: s.badge,
      eyebrow: s.eyebrow ?? f?.titleMr ?? null,
      title: splitAccent(s.title),
      subtitle: s.subtitle ?? (f ? `${fmt.format(f.startsAt)} · ${f.venue.name}` : null),
      points: (s.points ?? "").split(/\r?\n/).map((p) => p.trim()).filter(Boolean).slice(0, 4),
      ctas,
      dishes: toGallery(s.media).map((m) => ({ id: m.id, url: m.url, alt: m.alt ?? "", caption: m.caption })),
    };
  });
}
