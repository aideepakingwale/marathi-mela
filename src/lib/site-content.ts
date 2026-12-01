import "server-only";
import { cache } from "react";
import { z } from "zod";
import { db } from "./db";

// Editable site text and settings. Each section is stored as one JSON document in SiteContent.
// Anything missing or invalid falls back to these defaults, so the site never shows a blank.

const text = (max: number) => z.string().trim().max(max);
/** A link on this site (/path or #anchor), or empty. */
const internalHref = z.string().trim().max(200).regex(/^$|^(\/(?!\/)[^\s]*|#[\w-]+)$/, "Use a link on this site, like /festivals");
/** An https:// link, or empty. */
const httpsUrl = z.string().trim().max(300).regex(/^$|^https:\/\/[^\s]+$/, "Use a full https:// link");

export const generalSchema = z.object({
  siteName: text(60).min(2),
  siteNameMr: text(80),
  taglineMr: text(120),
  tagline: text(160),
  metaDescription: text(300),
  announcementOn: z.boolean(),
  announcement: text(200),
  announcementHref: internalHref,
  footerAbout: text(300),
  footerNote: text(200),
  contactEmail: z.string().trim().max(120).regex(/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email"),
  whatsapp: httpsUrl,
  instagram: httpsUrl,
  facebook: httpsUrl,
});

export const homeSchema = z.object({
  show: z.object({
    festivals: z.boolean(), cook: z.boolean(), expect: z.boolean(), dress: z.boolean(), kitchen: z.boolean(),
    menu: z.boolean(), how: z.boolean(), faq: z.boolean(), cta: z.boolean(),
  }),
  festivalsEyebrow: text(80), festivalsTitle: text(120),
  cookEyebrow: text(80), cookTitle: text(120), cookText: text(400),
  expectEyebrow: text(120), expectTitle: text(120),
  expect: z.array(z.object({ icon: text(8), title: text(60), mr: text(60), text: text(300) })).max(8),
  kitchenEyebrow: text(80), kitchenTitle: text(120),
  menuEyebrow: text(80), menuTitle: text(120), menuIntro: text(300),
  howTitle: text(120),
  how: z.array(z.object({ title: text(80), text: text(300) })).max(6),
  faqTitle: text(120),
  faq: z.array(z.object({ q: text(200), a: text(1200) })).max(20),
  ctaTitle: text(120), ctaText: text(300), ctaLabel: text(40), ctaHref: internalHref,
});

export const carouselSchema = z.object({
  autoplay: z.boolean(),
  intervalSeconds: z.number().int().min(4).max(15),
  showThumbnails: z.boolean(),
  showCounter: z.boolean(),
});

export const ourCookSchema = z.object({
  enabled: z.boolean(),
  name: text(80).min(2),
  eyebrowMr: text(80),
  role: text(120),
  intro: text(600),
  storyEyebrowMr: text(80),
  storyTitle: text(160),
  story: text(4000), // paragraphs separated by a blank line
  stats: z.array(z.object({ big: text(30), small: text(80) })).max(4),
  bigMenuTitle: text(120),
  bigMenu: text(600), // one dish per line
  brandName: text(60), brandNameMr: text(60), brandTagline: text(160), brandText: text(400),
  cuisinesTitle: text(120),
  cuisines: z.array(z.object({ en: text(60), mr: text(60), text: text(600) })).max(8),
  strengths: text(1200), // one per line
  credentials: z.array(z.object({ label: text(40), value: text(120) })).max(4),
  portfolioTitle: text(120), portfolioIntro: text(300),
  ctaTitle: text(120), ctaText: text(300),
});

export const legalSchema = z.object({
  terms: text(20000), // "## " starts a heading; blank lines separate paragraphs
  privacy: text(20000),
});

export const SECTIONS = { general: generalSchema, home: homeSchema, carousel: carouselSchema, ourCook: ourCookSchema, legal: legalSchema } as const;
export type SectionKey = keyof typeof SECTIONS;
export type SiteSection<K extends SectionKey> = z.infer<(typeof SECTIONS)[K]>;

export const DEFAULTS: { [K in SectionKey]: SiteSection<K> } = {
  general: {
    siteName: "Marathi Mela",
    siteNameMr: "मराठी खाद्य मेळा",
    taglineMr: "घरगुती चव, सणासुदीचा थाट",
    tagline: "home-cooked Maharashtrian food festivals",
    metaDescription: "Book unlimited Maharashtrian thali festivals in west London: varan bhaat, bhakri, puran poli, misal and Kolhapuri rassa, cooked at home and served pangat-style.",
    announcementOn: false,
    announcement: "",
    announcementHref: "",
    footerAbout: "Home-cooked Maharashtrian food festivals in west London, served pangat-style.",
    footerNote: "Registered food business. Hygiene rating shown at every event.",
    contactEmail: "",
    whatsapp: "",
    instagram: "",
    facebook: "",
  },
  home: {
    show: { festivals: true, cook: true, expect: true, dress: true, kitchen: true, menu: true, how: true, faq: true, cta: true },
    festivalsEyebrow: "येणारे मेळे", festivalsTitle: "Upcoming *festivals*",
    cookEyebrow: "आमची सुगरण", cookTitle: "Cooked by *Dhanashri*",
    cookText: "Twenty years of Indian cooking, fifteen of them for parties and functions, and once a complete Maharashtrian menu for 100+ guests, cooked single-handed.",
    expectEyebrow: "मेळा म्हणजे फक्त जेवण नव्हे", expectTitle: "A mela, not just a *meal*",
    expect: [
      { icon: "🍃", title: "Pangat seating", mr: "पंगत", text: "Sit together and eat from steel thalis or banana leaves, the way family feasts are served at home." },
      { icon: "♾️", title: "Unlimited thali", mr: "हवे तेवढे", text: "Bhakri, chapati, varan bhaat, bhaji and more, refilled at your table until you're full." },
      { icon: "🪔", title: "Festival atmosphere", mr: "सणाचा थाट", text: "Rangoli at the door, marigold torans, Marathi music and traditional wear welcome." },
      { icon: "🏡", title: "Cooked at home", mr: "घरगुती चव", text: "Recipes from Pune, Kolhapur and the Konkan coast, cooked fresh by our own home cook." },
    ],
    kitchenEyebrow: "तिच्या स्वयंपाकघरातून", kitchenTitle: "From Dhanashri’s *kitchen*",
    menuEyebrow: "आमची खासियत", menuTitle: "From Pune, Kolhapur and the *Konkan*",
    menuIntro: "Each festival has its own menu. These are some of the dishes our guests ask for most.",
    howTitle: "How booking works",
    how: [
      { title: "Choose a festival and sitting", text: "Pick the date and time that suits you and see the full menu, with allergens." },
      { title: "Pay securely online", text: "Your seats are held while you pay by card. You'll get a booking reference straight away." },
      { title: "Come hungry", text: "Show your reference at the door. Tell us about any allergies and we'll guide you." },
    ],
    faqTitle: "Questions",
    faq: [
      { q: "Is the food vegetarian?", a: "The thali is fully vegetarian. Non-veg (Kolhapuri tambda and pandhra rassa, alani bhaat) is an add-on, cooked and served separately with its own utensils." },
      { q: "Can you cater for allergies?", a: "Every dish lists its allergens. Many dishes contain peanuts, sesame, mustard, milk or gluten. Tell us about allergies when booking and talk to our team on the day; we can't guarantee a dish is free from traces." },
      { q: "Is the meat halal?", a: "Yes. All chicken and mutton is halal." },
      { q: "Do children need a ticket?", a: "Children aged 4–11 have a half-price ticket. Under 4s eat free and don't need one." },
      { q: "Can I cancel?", a: "Each festival shows its cancellation policy before you pay. Usually you get a full refund up to 7 days before; after that you can pass your ticket to someone else." },
      { q: "How long is each sitting?", a: "About 90 minutes, so everyone can eat without rushing and we can reset for the next sitting." },
    ],
    ctaTitle: "Don’t miss the next mela", ctaText: "Register once and book any festival in a few taps.", ctaLabel: "Create an account", ctaHref: "/register",
  },
  carousel: { autoplay: true, intervalSeconds: 7, showThumbnails: true, showCounter: true },
  ourCook: {
    enabled: true,
    name: "Dhanashri Ingwale",
    eyebrowMr: "आमची सुगरण",
    role: "Home chef · Maharashtrian and Indian cuisine",
    intro: "Every dish at our melas is cooked by Dhanashri. She has cooked Indian food for twenty years, for a multi-generation family and for parties and functions in India and here in the UK.",
    storyEyebrowMr: "तिची गोष्ट",
    storyTitle: "Cooking for the people she loves, and now for *you*",
    story: "Dhanashri’s cooking began at home. Twenty years of cooking for a multi-generation household taught her to cook for strict dietary needs, fasting days and festival feasts alike, and cooking classes in India broadened her repertoire.\n\nFor the last fifteen years she has cooked for private parties, family celebrations and office functions in India and the UK. For one office function she planned and cooked the entire Maharashtrian menu herself, for more than 100 guests: mains, rice, puris, desserts and chaat.\n\nHer cooking is built on traditional methods: her own goda masala, a careful tadka, batters fermented the slow way, and breads and sweets made by hand.",
    stats: [
      { big: "20 years", small: "of Indian cooking" },
      { big: "15 years", small: "cooking for private parties and functions" },
      { big: "100+ guests", small: "a complete menu, cooked single-handed" },
    ],
    bigMenuTitle: "The menu she cooked alone for 100+ guests",
    bigMenu: "Bharli vangi\nChicken masala\nCurries\nMasale bhaat\nPuri\nBasundi\nKheer\nRasmalai\nChaat",
    brandName: "Mai Ka Zaika", brandNameMr: "माई का ज़ायका",
    brandTagline: "A taste of mother’s hand, all the way in a foreign land",
    brandText: "Mai Ka Zaika is Dhanashri’s own kitchen brand, from Diwali faral boxes to festival feasts.",
    cuisinesTitle: "What she *cooks*",
    cuisines: [
      { en: "Maharashtrian", mr: "महाराष्ट्रीय", text: "Traditional methods and her own goda masala. Misal pav, vada pav, puran poli, bharli vangi, pithla bhakri, kothimbir vadi, ukadiche modak, Kolhapuri tambda and pandhra rassa, masale bhaat and sabudana khichdi." },
      { en: "South Indian", mr: "दाक्षिणात्य", text: "Idli and dosa batters fermented the slow way, sambar, rasam, puliogare rice and ghee roast, finished with a proper tadka." },
      { en: "Punjabi and North Indian", mr: "पंजाबी", text: "Rich gravies: dal makhani, butter chicken, korma and paneer dishes, chole bhature, biryanis, and breads from naan to paratha." },
      { en: "Snacks, chaat and sweets", mr: "चाट आणि गोड", text: "Poha, upma, pakodas, dabeli, dahi puri, dahi wada, pani puri, papdi chaat, corn cutlets and dhokla. Sweets from jalebi, gajar halwa and gulab jamun to besan ladoo, gujia, basundi, kheer and rasmalai." },
    ],
    strengths: "Spice blending and tempering (tadka)\nVegetarian and non-vegetarian curries and gravies\nFermented batters, handmade breads and Indian sweets\nPlanning and cooking a complete menu for a large function\nStrict dietary needs, from fasting (upvas) food to family diets",
    credentials: [
      { label: "Food safety", value: "Food hygiene certificate, Hounslow Council" },
      { label: "Training", value: "Cooking classes in India (5+)" },
      { label: "Speaks", value: "Marathi, Hindi and English" },
    ],
    portfolioTitle: "From her *kitchen*",
    portfolioIntro: "Photographs of food Dhanashri has cooked at home and for private events. Tap any photo to see it larger.",
    ctaTitle: "Come and taste it",
    ctaText: "Book a seat at the next mela and Dhanashri’s thali is yours, refilled until you’re full.",
  },
  legal: {
    terms: `Template text. Have it reviewed by a solicitor before you take real bookings.

These terms apply to every booking. Each festival can add its own terms, which are shown on the festival page and must be accepted when booking.

## 1. Your booking
A booking is confirmed once payment succeeds and you receive a booking reference. Seats are held for a short time while you pay; if payment isn’t completed in that time the seats are released.

## 2. Prices
Prices are in pounds sterling and include VAT where we are VAT registered. Any booking fee is shown before you pay. Offers and loyalty points can’t be combined unless the offer says so, and have no cash value.

## 3. Cancellations and refunds
Each festival’s cancellation policy is shown before you book. If we cancel or move a festival, you can have a full refund. Points used on a refunded booking are returned; points earned on it are removed.

## 4. Food, allergies and diet
Tell us about allergies and dietary needs when you book. Dishes are prepared in a kitchen that handles all 14 major allergens, so we can’t rule out traces. See our allergen information page.

## 5. On the day
Please arrive at your sitting time. Unlimited refills are for eating at the venue and can’t be taken away. We may refuse entry to anyone behaving unsafely.

## 6. Loyalty scheme
Points are earned on the amount you pay, excluding fees, once your booking is confirmed. Points expire after the period shown in your account. We may change or end the scheme with reasonable notice.

## 7. Your rights
Nothing in these terms affects your statutory rights under the Consumer Rights Act 2015.`,
    privacy: `Template text. Add your business name, address and ICO registration number, and have it reviewed before going live.

## What we collect
Your name, email, phone number, bookings, the dishes you mark as interesting, waitlist requests, dietary and allergy notes, and loyalty points. Card payments are handled by Stripe; we never see or store your card number.

## Why
To run your booking (contract), to keep you safe with allergy information (with your consent, which you can withdraw), to plan how much food to cook, and to meet tax and accounting rules (legal obligation).

## Who we share it with
Stripe (payments) and our hosting provider. We don’t sell your data.

## How long we keep it
Booking and payment records for 6 years for tax. Allergy notes only for as long as needed after the festival [set your period, for example 3 months]. You can close your account at any time.

## Cookies
We use one essential cookie to keep you signed in. We don’t use advertising or tracking cookies.

## Your rights
You can ask to see, correct or delete your data, or object to how we use it. If you’re unhappy you can complain to the Information Commissioner’s Office (ico.org.uk).`,
  },
};

/** One section, stored values merged over the defaults. Cached per request. */
export const getContent = cache(async <K extends SectionKey>(key: K): Promise<SiteSection<K>> => {
  const row = await db.siteContent.findUnique({ where: { key } });
  if (!row) return DEFAULTS[key];
  try {
    const merged = { ...DEFAULTS[key], ...JSON.parse(row.value) };
    const parsed = SECTIONS[key].safeParse(merged);
    return (parsed.success ? parsed.data : DEFAULTS[key]) as SiteSection<K>;
  } catch {
    return DEFAULTS[key];
  }
});

/** Lines of a multi-line field, trimmed, blanks dropped. */
export const lines = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
