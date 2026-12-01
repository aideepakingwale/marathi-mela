import { z } from "zod";
import { BOOKING_STATUSES, DIETS, FESTIVAL_SECTIONS, FESTIVAL_STATUSES, MENU_CATEGORIES, UNITS } from "./constants";
import { poundsToPence } from "./money";
import { londonLocalToUtc } from "./time";

const values = <T extends { value: string }>(l: readonly T[]) => l.map((x) => x.value) as [string, ...string[]];

export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());
export const money = z.preprocess((v) => poundsToPence(v as string), z.number({ error: "Enter an amount such as 12.50" }).int().min(0).max(1_000_000_00));
const optionalMoney = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? undefined : poundsToPence(v as string)),
  z.number({ error: "Enter an amount such as 12.50" }).int().min(0).optional(),
);
const londonDate = z.preprocess((v) => londonLocalToUtc(v as string), z.date({ error: "Enter a date and time" }));
const optionalLondonDate = z.preprocess((v) => (v ? londonLocalToUtc(v as string) : undefined), z.date().optional());
/** An optional positive quantity, e.g. a pack size of 10 (kg). Blank means not set. */
const optionalQty = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? undefined : v),
  z.coerce.number({ error: "Enter a number such as 10 or 2.5" }).positive("Must be more than 0").max(100_000).optional(),
);
const int = (min: number, max: number) => z.coerce.number({ error: "Enter a whole number" }).int().min(min).max(max);

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name").max(80),
    email: z.email("Enter a valid email address").trim().toLowerCase().max(120),
    phone: z.preprocess((v) => (typeof v === "string" ? v.replace(/[\s()-]/g, "") : v),
      z.string().regex(/^(\+44|0)\d{9,10}$/, "Enter a UK mobile or phone number")),
    password: z.string().min(10, "Use at least 10 characters").max(128),
    confirm: z.string(),
    marketingOptIn: checkbox,
    terms: checkbox.refine((v) => v, "Please accept the terms and privacy notice"),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });

export const forgotPasswordSchema = z.object({
  email: z.email("Enter a valid email address").trim().toLowerCase().max(120),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20).max(200),
    password: z.string().min(10, "Use at least 10 characters").max(128),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });

export const loginSchema = z.object({
  email: z.email("Enter a valid email address").trim().toLowerCase(),
  password: z.string().min(1, "Enter your password"),
});

export const venueSchema = z.object({
  name: z.string().trim().min(2).max(120),
  addressLine1: z.string().trim().min(2).max(160),
  addressLine2: optionalText(160),
  city: z.string().trim().min(2).max(80),
  postcode: z.string().trim().toUpperCase().regex(/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/, "Enter a UK postcode"),
  capacity: int(1, 5000),
  kitchen: z.enum(["FULL", "WELL_EQUIPPED", "BASIC"]),
  meatAllowed: checkbox,
  mapUrl: z.preprocess((v) => (v === "" ? undefined : v), z.url().max(500).optional()),
  notes: optionalText(2000),
});

export const ingredientSchema = z.object({
  name: z.string().trim().min(2).max(80),
  unit: z.enum(values(UNITS)),
  price: money,
  allergens: z.array(z.string()).default([]),
  supplier: optionalText(120),
  packSize: optionalQty,
  packLabel: optionalText(40),
  reorderLevel: optionalQty,
  active: checkbox,
});

/** A stock movement entered by an admin. Quantities are in the ingredient's unit (kg, litres or pieces). */
export const stockMoveSchema = z.object({
  ingredientId: z.string().min(1),
  kind: z.enum(["RECEIVE", "USE", "WASTE", "COUNT"]),
  qty: z.coerce.number({ error: "Enter a quantity such as 2.5" }).min(0, "Can't be negative").max(100_000),
  cost: optionalMoney,
  note: optionalText(200),
}).refine((d) => d.kind === "COUNT" || d.qty > 0, { path: ["qty"], message: "Enter more than 0" });

export const menuItemSchema = z.object({
  name: z.string().trim().min(2).max(100),
  nameMr: optionalText(100),
  description: optionalText(600),
  category: z.enum(values(MENU_CATEGORIES)),
  diet: z.enum(values(DIETS)),
  spiceLevel: int(0, 3),
  portion: optionalText(60),
  defaultPrice: money,
  isGlutenFree: checkbox,
  isJainOption: checkbox,
  isFasting: checkbox,
  isHalal: checkbox,
  active: checkbox,
});

export const recipeLineSchema = z.object({
  ingredientId: z.string().min(1, "Choose an ingredient"),
  quantity: z.coerce.number({ error: "Enter a quantity" }).positive("Quantity must be more than 0").max(100000),
});

export const festivalSchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    titleMr: optionalText(120),
    slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens").max(80),
    tagline: optionalText(160),
    description: z.string().trim().min(20, "Describe the festival in a few sentences").max(5000),
    theme: optionalText(60),
    venueId: z.string().min(1, "Choose a venue"),
    startsAt: londonDate,
    endsAt: londonDate,
    bookingOpensAt: optionalLondonDate,
    bookingClosesAt: optionalLondonDate,
    maxTicketsPerBooking: int(1, 50),
    dressCode: optionalText(160),
    cancellationPolicy: optionalText(1000),
    terms: optionalText(8000),
    instructions: optionalText(4000),
    isUnlimited: checkbox,
    refillFactor: z.coerce.number({ error: "Enter a number such as 1.3" }).min(1).max(3),
    status: z.enum(FESTIVAL_STATUSES),
  })
  .refine((d) => d.endsAt > d.startsAt, { path: ["endsAt"], message: "End must be after start" })
  .refine((d) => !d.bookingClosesAt || d.bookingClosesAt <= d.startsAt, { path: ["bookingClosesAt"], message: "Booking must close before the festival starts" })
  .refine((d) => !d.bookingOpensAt || !d.bookingClosesAt || d.bookingOpensAt < d.bookingClosesAt, { path: ["bookingOpensAt"], message: "Opening must be before closing" });

export const sittingSchema = z
  .object({ label: z.string().trim().min(2).max(60), startsAt: londonDate, endsAt: londonDate, capacity: int(1, 2000) })
  .refine((d) => d.endsAt > d.startsAt, { path: ["endsAt"], message: "End must be after start" });

export const ticketTypeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: optionalText(200),
  kind: z.enum(["ADMISSION", "ADDON"]),
  offering: z.preprocess((v) => (v === "" ? undefined : v), z.enum(values(FESTIVAL_SECTIONS)).optional()),
  capacity: z.preprocess((v) => (v === "" || v === null || v === undefined ? undefined : v), z.coerce.number({ error: "Enter a whole number" }).int().min(1).max(5000).optional()),
  price: money,
  maxPerBooking: int(1, 50),
  portionFactor: z.coerce.number({ error: "Enter a number such as 1 or 0.5" }).min(0).max(3),
  sortOrder: int(0, 999).default(0),
});

export const festivalMenuItemSchema = z.object({
  menuItemId: z.string().min(1, "Choose a dish"),
  section: z.enum(values(FESTIVAL_SECTIONS)),
  included: checkbox,
  price: optionalMoney,
  portionsPerGuest: z.coerce.number({ error: "Enter a number such as 1 or 2" }).min(0.1).max(10),
  sortOrder: int(0, 999).default(0),
});

export const bookingRequestSchema = z.object({
  festivalId: z.string().min(1),
  sittingId: z.string().min(1, "Choose a sitting"),
  items: z.array(z.object({ ticketTypeId: z.string().min(1), quantity: int(0, 50) })).min(1),
  phone: z.preprocess((v) => (typeof v === "string" ? v.replace(/[\s()-]/g, "") : v),
    z.string().regex(/^(\+44|0)\d{9,10}$/, "Enter a UK mobile or phone number")),
  allergyNotes: optionalText(500),
  acceptPolicy: checkbox.refine((v) => v, "Please accept the event terms, allergen and cancellation information"),
  interests: z.array(z.string().min(1)).max(40).default([]),
  promoCode: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().toUpperCase().max(40).optional()),
  redeemPoints: z.preprocess((v) => (v === "" || v === null || v === undefined ? 0 : v), z.coerce.number().int().min(0).max(1_000_000)),
});

export const offerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    description: optionalText(300),
    code: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/, "Use 3-30 letters, numbers or hyphens").optional()),
    kind: z.enum(["PERCENT", "FIXED", "PER_SEAT"]),
    percent: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(1).max(100).optional()),
    amount: optionalMoney,
    festivalId: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
    minSeats: int(1, 50),
    // Blank means no minimum purchase
    minSubtotal: optionalMoney.transform((v) => v ?? 0),
    maxDiscount: optionalMoney,
    validFrom: optionalLondonDate,
    validUntil: optionalLondonDate,
    bookBeforeDays: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(1).max(365).optional()),
    newCustomersOnly: checkbox,
    maxUses: z.preprocess((v) => (v === "" ? undefined : v), z.coerce.number().int().min(1).max(100000).optional()),
    maxUsesPerUser: int(1, 100),
    active: checkbox,
  })
  .refine((d) => (d.kind === "PERCENT" ? d.percent !== undefined : d.amount !== undefined && d.amount > 0), { path: ["value"], message: "Enter the discount amount" })
  .refine((d) => !d.validFrom || !d.validUntil || d.validFrom < d.validUntil, { path: ["validUntil"], message: "End must be after start" });

export const loyaltySchemeSchema = z.object({
  enabled: checkbox,
  name: z.string().trim().min(2).max(40),
  nameMr: optionalText(40),
  pointsPerPound: int(1, 100),
  pointValue: z.preprocess((v) => poundsToPence(v as string), z.number({ error: "Enter a value such as 0.01" }).int().min(1).max(100)),
  minRedeemPoints: int(0, 100000),
  maxRedeemPercent: int(1, 100),
  expiryMonths: int(0, 60),
  welcomeBonus: int(0, 100000),
});

export const loyaltyTierSchema = z.object({
  name: z.string().trim().min(2).max(30),
  minLifetimePoints: int(0, 10_000_000),
  multiplier: z.coerce.number({ error: "Enter a number such as 1.25" }).min(1).max(5),
  perks: optionalText(200),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Choose a colour"),
});

export const pointsAdjustSchema = z.object({
  email: z.email("Enter the member's email").trim().toLowerCase(),
  points: z.coerce.number({ error: "Enter a whole number" }).int().min(-100000).max(100000).refine((v) => v !== 0, "Enter a number other than 0"),
  note: z.string().trim().min(3, "Say why").max(200),
});

export const waitlistSchema = z.object({
  festivalId: z.string().min(1),
  offering: z.preprocess((v) => (v === "" || v === "ANY" ? undefined : v), z.enum(values(FESTIVAL_SECTIONS)).optional()),
  sittingId: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
  partySize: int(1, 20),
  note: optionalText(300),
});

export const paymentConfigSchema = z.object({
  provider: z.enum(["SIMULATED", "STRIPE"]),
  mode: z.enum(["TEST", "LIVE"]),
  publishableKey: optionalText(255),
  secretKey: optionalText(255),
  webhookSecret: optionalText(255),
  bookingFee: money,
  pricesIncludeVat: checkbox,
  vatNumber: optionalText(20),
  holdMinutes: int(30, 120),
});

/** Links in slides must stay on this site: a path like /festivals or an anchor like #menu. */
const internalHref = z.preprocess(
  (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : undefined),
  z.string().max(200).regex(/^(\/(?!\/)[^\s]*|#[\w-]+)$/, "Use a link on this site, like /festivals or #menu").optional(),
);

export const heroSlideSchema = z.object({
  eyebrow: optionalText(80),
  title: z.string().trim().min(3, "Enter a headline").max(120),
  subtitle: optionalText(280),
  points: optionalText(400),
  ctaLabel: optionalText(40),
  ctaHref: internalHref,
  cta2Label: optionalText(40),
  cta2Href: internalHref,
  theme: z.enum(["rani", "paithani", "hirva", "kali", "morpankhi", "maroon"]),
  badge: z.preprocess((v) => (v === "" ? undefined : v), z.enum(["VEG", "NONVEG", "FASTING", "CHAAT"]).optional()),
  festivalId: z.preprocess((v) => (v === "" ? undefined : v), z.string().optional()),
  active: checkbox,
  sortOrder: int(0, 999).default(0),
});

export const bookingStatusSchema = z.enum(BOOKING_STATUSES);

/** Field errors keyed by field name, for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const k = String(issue.path[0] ?? "_form");
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}

export type FormState = { ok?: boolean; message?: string; errors?: Record<string, string> };
