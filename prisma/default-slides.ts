// The default home page slides: a welcome, then one slide per menu (veg thali, non-veg, upvas, chaat),
// a festival slide and the cook. Created by the seed when there are none; edit them in Admin → Home slides.
// Dishes are added separately (Admin, or prisma/import-photos.ts with target "SLIDE:<title>").
import type { PrismaClient } from "@prisma/client";

type DefaultSlide = {
  theme: string; badge?: string | null; festivalSlug?: string; eyebrow: string | null; title: string; subtitle: string | null;
  points: string; ctaLabel: string | null; ctaHref: string | null; cta2Label: string | null; cta2Href: string | null;
};

export const DEFAULT_SLIDES: DefaultSlide[] = [
  {
    theme: "rani",
    eyebrow: "घरगुती चव, सणासुदीचा थाट",
    title: "Maharashtrian food festivals, cooked at *home*",
    subtitle: "Weekend food melas in west London: an unlimited Marathi thali, served pangat-style with the warmth of a family feast.",
    points: "Unlimited thali refills\nCooked fresh on the day\nPangat-style seating\nSeats sold in advance",
    ctaLabel: "See upcoming festivals", ctaHref: "/festivals", cta2Label: "Meet our cook", cta2Href: "/our-cook",
  },
  {
    theme: "hirva", badge: "VEG",
    eyebrow: "शाकाहारी थाळी",
    title: "The unlimited *veg* thali",
    subtitle: "Refilled at your table until you’re full. Each festival has its own menu.",
    points: "Varan bhaat with tup\nBharli vangi and pithla\nJowar bhakri and chapati\nPuran poli and solkadhi",
    ctaLabel: "See the menus", ctaHref: "/festivals", cta2Label: null, cta2Href: null,
  },
  {
    theme: "kali", badge: "NONVEG",
    eyebrow: "मांसाहारी",
    title: "Kolhapuri *rassa*, the non-veg add-on",
    subtitle: "Added to the veg thali at festivals that offer it, with limited portions.",
    points: "Tambda rassa: fiery and red\nPandhra rassa: white and mild\nAlani bhaat\nHalal, cooked and served separately",
    ctaLabel: "See festivals", ctaHref: "/festivals", cta2Label: null, cta2Href: null,
  },
  {
    theme: "morpankhi", badge: "FASTING",
    eyebrow: "उपवास थाळी",
    title: "An *upvas* thali for fasting days",
    subtitle: "For guests keeping a fast: a full plate made the upvas way.",
    points: "Sabudana khichdi\nNo grains, onion or garlic\nBooked as its own ticket\nLimited places",
    ctaLabel: "See festivals", ctaHref: "/festivals", cta2Label: null, cta2Href: null,
  },
  {
    theme: "paithani", badge: "CHAAT",
    eyebrow: "चटपटीत चाट",
    title: "The *chaat* counter",
    subtitle: "Crisp puris and fresh chutneys, made from scratch.",
    points: "Pani puri\nBhel\nFresh green and tamarind chutneys\nPaid separately at the counter",
    ctaLabel: "See festivals", ctaHref: "/festivals", cta2Label: "See her food", cta2Href: "/our-cook#portfolio",
  },
  {
    theme: "maroon",
    festivalSlug: "gudi-padwa-marathi-mela-2027",
    eyebrow: null, // taken from the festival's Marathi title
    title: "Gudi Padwa food *mela*",
    subtitle: null, // date and venue come from the festival
    points: "Unlimited veg thali\nTambda and pandhra rassa add-on\nUpvas thali for fasting guests\nBhel and pani puri counter",
    ctaLabel: "Book seats", ctaHref: null, cta2Label: "All festivals", cta2Href: "/festivals",
  },
  {
    theme: "rani",
    eyebrow: "आमची सुगरण",
    title: "Cooked by *Dhanashri*",
    subtitle: "Twenty years of Indian cooking, from Kolhapuri rassa to hand-shaped modak.",
    points: "20 years of cooking\nFunctions for 100+ guests\nFood hygiene certificate\nMaharashtrian, South Indian and Punjabi",
    ctaLabel: "Meet our cook", ctaHref: "/our-cook", cta2Label: null, cta2Href: null,
  },
];

export async function seedDefaultSlides(db: PrismaClient) {
  if (await db.heroSlide.count()) return 0;
  let order = 0;
  for (const { festivalSlug, ...s } of DEFAULT_SLIDES) {
    const festival = festivalSlug ? await db.festival.findUnique({ where: { slug: festivalSlug }, select: { id: true } }) : null;
    await db.heroSlide.create({ data: { ...s, badge: s.badge ?? null, festivalId: festival?.id ?? null, sortOrder: order++ } });
  }
  return order;
}

// Run on its own: npx tsx prisma/default-slides.ts
if (process.argv[1]?.endsWith("default-slides.ts")) {
  import("@prisma/client").then(async ({ PrismaClient }) => {
    const db = new PrismaClient();
    console.log("slides created:", await seedDefaultSlides(db));
    await db.$disconnect();
  });
}
