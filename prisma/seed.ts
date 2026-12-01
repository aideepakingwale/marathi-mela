import { seedDefaultSlides } from "./default-slides";
/* Seeds master data from the business plan's recipe costing, plus sample venues and festivals.
   Safe to run more than once: everything is upserted by name or slug. */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

// name, unit, price in pence per unit, allergens
const INGREDIENTS: [string, "KG" | "LITRE" | "EACH", number, string][] = [
  ["Atta (wheat flour)", "KG", 90, "GLUTEN"], ["Basmati rice", "KG", 250, ""], ["Besan (gram flour)", "KG", 220, ""],
  ["Brinjal (small)", "KG", 400, ""], ["Cardamom, cashews and almonds", "KG", 2000, "NUTS"], ["Chana dal", "KG", 220, ""],
  ["Chicken (halal, curry cut)", "KG", 450, ""], ["Coconut", "KG", 500, ""], ["Colocasia (alu) leaves", "KG", 1000, ""],
  ["Coriander", "KG", 600, ""], ["Cucumber", "KG", 120, ""], ["Ghee", "KG", 900, "MILK"], ["Ginger-garlic", "KG", 400, ""],
  ["Green chilli", "KG", 500, ""], ["Hung curd", "KG", 360, "MILK"], ["Jaggery", "KG", 300, ""], ["Jowar flour", "KG", 250, ""],
  ["Kokum", "KG", 1500, ""], ["Maida", "KG", 90, "GLUTEN"], ["Matki (moth beans)", "KG", 300, ""], ["Milk", "LITRE", 110, "MILK"],
  ["Mutton (halal, bone-in)", "KG", 1100, ""], ["Oil", "LITRE", 180, ""], ["Onion", "KG", 90, ""], ["Peanuts", "KG", 300, "PEANUTS"],
  ["Poha", "KG", 200, ""], ["Potato", "KG", 80, ""], ["Puffed rice (kurmura)", "KG", 300, ""], ["Rava (semolina)", "KG", 150, "GLUTEN"],
  ["Rice (sona masoori)", "KG", 180, ""], ["Rice flour", "KG", 180, ""], ["Sabudana", "KG", 250, ""], ["Sesame", "KG", 400, "SESAME"],
  ["Sev", "KG", 500, ""], ["Spices and masalas (incl. mustard seeds)", "KG", 1200, "MUSTARD"], ["Sugar", "KG", 100, ""],
  ["Tamarind", "KG", 400, ""], ["Tomato", "KG", 200, ""], ["Toor dal", "KG", 250, ""], ["White vatana (dried peas)", "KG", 220, ""],
  ["Yoghurt", "KG", 180, "MILK"], ["Pav", "EACH", 15, "GLUTEN"], ["Egg", "EACH", 22, "EGGS"], ["Papad", "EACH", 5, ""],
  ["Pani puri puris", "EACH", 3, "GLUTEN"], ["Lemon", "EACH", 25, ""],
];

type Dish = {
  name: string; mr: string; cat: string; diet?: string; portion: string; price: number; desc: string;
  gf?: boolean; jain?: boolean; fast?: boolean; halal?: boolean; spice?: number; recipe: [string, number][];
};
const S = "Spices and masalas (incl. mustard seeds)";
const DISHES: Dish[] = [
  { name: "Kanda pohe", mr: "कांदे पोहे", cat: "BREAKFAST", portion: "180 g", price: 400, desc: "Flattened rice with onion, potato, peanuts and curry leaves.", gf: true, recipe: [["Poha", 70], ["Onion", 40], ["Potato", 30], ["Peanuts", 10], ["Oil", 10], ["Coriander", 3], [S, 3], ["Green chilli", 3]] },
  { name: "Upma", mr: "उपमा", cat: "BREAKFAST", portion: "180 g", price: 400, desc: "Savoury semolina with ghee, peanuts and green chilli.", recipe: [["Rava (semolina)", 60], ["Onion", 30], ["Oil", 10], ["Ghee", 3], ["Peanuts", 5], [S, 2], ["Green chilli", 3], ["Coriander", 3]] },
  { name: "Misal pav", mr: "मिसळ पाव", cat: "BREAKFAST", portion: "250 g usal + 2 pav", price: 700, spice: 3, desc: "Spicy sprouted moth-bean curry topped with sev, served with pav.", recipe: [["Matki (moth beans)", 60], ["Onion", 40], ["Tomato", 20], ["Coconut", 10], ["Oil", 15], [S, 6], ["Sev", 20], ["Pav", 2], ["Lemon", 0.25], ["Coriander", 3]] },
  { name: "Vada pav", mr: "वडा पाव", cat: "BREAKFAST", portion: "1 vada + 1 pav", price: 400, spice: 2, desc: "Mumbai's favourite: spiced potato fritter in a soft pav with chutneys.", recipe: [["Potato", 100], ["Besan (gram flour)", 30], ["Oil", 20], ["Ginger-garlic", 5], ["Green chilli", 3], [S, 2], ["Pav", 1], ["Coriander", 2]] },
  { name: "Thalipeeth", mr: "थालीपीठ", cat: "BREAKFAST", portion: "1 large", price: 500, desc: "Multigrain flatbread with onion, served with curd.", gf: true, recipe: [["Jowar flour", 40], ["Besan (gram flour)", 20], ["Rice flour", 20], ["Onion", 30], ["Oil", 10], [S, 3], ["Yoghurt", 30]] },
  { name: "Puri bhaji", mr: "पुरी भाजी", cat: "BREAKFAST", portion: "4 puri + 150 g bhaji", price: 600, desc: "Puffed puris with turmeric potato bhaji.", recipe: [["Atta (wheat flour)", 70], ["Oil", 25], ["Potato", 150], ["Onion", 20], [S, 3], ["Coriander", 2]] },
  { name: "Sabudana khichdi", mr: "साबुदाणा खिचडी", cat: "FASTING", portion: "200 g", price: 500, gf: true, fast: true, desc: "Tapioca pearls with peanuts and potato, made for upvas.", recipe: [["Sabudana", 80], ["Peanuts", 25], ["Potato", 40], ["Ghee", 10], ["Green chilli", 3], [S, 2], ["Coriander", 2]] },
  { name: "Chapati", mr: "पोळी", cat: "BREAD_RICE", portion: "1 piece", price: 100, desc: "Soft wheat chapati.", jain: true, recipe: [["Atta (wheat flour)", 35], ["Oil", 3]] },
  { name: "Jowar bhakri", mr: "ज्वारीची भाकरी", cat: "BREAD_RICE", portion: "1 piece", price: 150, gf: true, jain: true, desc: "Hand-patted sorghum flatbread.", recipe: [["Jowar flour", 50]] },
  { name: "Varan (dal) with ghee", mr: "वरण तूप", cat: "VEG_MAIN", portion: "150 g", price: 300, gf: true, jain: true, desc: "Simple toor dal with a spoon of ghee: the heart of a Marathi thali.", recipe: [["Toor dal", 40], ["Ghee", 5], [S, 1]] },
  { name: "Plain rice", mr: "भात", cat: "BREAD_RICE", portion: "150 g cooked", price: 200, gf: true, jain: true, diet: "VEGAN", desc: "Steamed rice.", recipe: [["Rice (sona masoori)", 60]] },
  { name: "Masale bhaat", mr: "मसाले भात", cat: "BREAD_RICE", portion: "150 g", price: 400, gf: true, desc: "Spiced rice with goda masala, coconut and cashews.", recipe: [["Rice (sona masoori)", 55], ["Oil", 8], [S, 4], ["Coconut", 5], ["Cardamom, cashews and almonds", 3], ["Onion", 15]] },
  { name: "Pithla", mr: "पिठलं", cat: "VEG_MAIN", portion: "120 g", price: 300, gf: true, diet: "VEGAN", desc: "Comforting gram-flour curry, best with bhakri.", recipe: [["Besan (gram flour)", 30], ["Onion", 30], ["Oil", 10], [S, 2], ["Green chilli", 2], ["Coriander", 2]] },
  { name: "Bharli vangi", mr: "भरली वांगी", cat: "VEG_MAIN", portion: "120 g", price: 500, gf: true, diet: "VEGAN", spice: 2, desc: "Baby aubergines stuffed with peanut, sesame and coconut masala.", recipe: [["Brinjal (small)", 90], ["Peanuts", 12], ["Sesame", 5], ["Coconut", 8], ["Onion", 20], ["Oil", 10], [S, 4], ["Jaggery", 3]] },
  { name: "Alu vadi", mr: "अळूवडी", cat: "SIDE", portion: "2 pieces", price: 400, gf: true, diet: "VEGAN", desc: "Colocasia leaf rolls with sweet-sour gram-flour filling.", recipe: [["Colocasia (alu) leaves", 25], ["Besan (gram flour)", 25], ["Tamarind", 3], ["Jaggery", 3], ["Oil", 12], [S, 2]] },
  { name: "Kanda bhaji", mr: "कांदा भजी", cat: "SIDE", portion: "4 pieces", price: 400, gf: true, diet: "VEGAN", desc: "Crisp onion fritters.", recipe: [["Onion", 60], ["Besan (gram flour)", 30], ["Oil", 15], [S, 2], ["Green chilli", 2]] },
  { name: "Koshimbir", mr: "कोशिंबीर", cat: "SIDE", portion: "60 g", price: 150, gf: true, desc: "Cucumber and peanut salad with curd.", recipe: [["Cucumber", 40], ["Peanuts", 8], ["Yoghurt", 10], [S, 1], ["Coriander", 2]] },
  { name: "Thecha", mr: "ठेचा", cat: "SIDE", portion: "15 g", price: 100, gf: true, diet: "VEGAN", spice: 3, desc: "Fiery green chilli and garlic chutney.", recipe: [["Green chilli", 8], ["Ginger-garlic", 3], ["Peanuts", 4], ["Oil", 2]] },
  { name: "Papad", mr: "पापड", cat: "SIDE", portion: "1 piece", price: 50, gf: true, diet: "VEGAN", desc: "Crisp papad.", recipe: [["Papad", 1], ["Oil", 2]] },
  { name: "Solkadhi", mr: "सोलकढी", cat: "DRINK", portion: "150 ml", price: 250, gf: true, diet: "VEGAN", desc: "Pink kokum and coconut milk drink from the Konkan coast.", recipe: [["Kokum", 5], ["Coconut", 25], ["Ginger-garlic", 2], [S, 1], ["Coriander", 1]] },
  { name: "Puran poli", mr: "पुरण पोळी", cat: "SWEET", portion: "1 piece", price: 400, desc: "Sweet flatbread stuffed with chana dal and jaggery, served with ghee.", recipe: [["Chana dal", 40], ["Jaggery", 40], ["Maida", 20], ["Atta (wheat flour)", 15], ["Ghee", 8], ["Cardamom, cashews and almonds", 1]] },
  { name: "Shrikhand", mr: "श्रीखंड", cat: "SWEET", portion: "80 g", price: 350, gf: true, desc: "Saffron and cardamom strained yoghurt.", recipe: [["Hung curd", 70], ["Sugar", 20], ["Cardamom, cashews and almonds", 2]] },
  { name: "Basundi", mr: "बासुंदी", cat: "SWEET", portion: "120 ml", price: 400, gf: true, desc: "Slow-reduced sweetened milk with nuts.", recipe: [["Milk", 300], ["Sugar", 20], ["Cardamom, cashews and almonds", 4]] },
  { name: "Chicken masala", mr: "चिकन मसाला", cat: "NONVEG_MAIN", diet: "NONVEG", portion: "180 g", price: 900, gf: true, halal: true, spice: 2, desc: "Home-style chicken curry with coconut masala.", recipe: [["Chicken (halal, curry cut)", 150], ["Onion", 50], ["Tomato", 30], ["Oil", 15], ["Ginger-garlic", 8], [S, 6], ["Coconut", 10], ["Coriander", 2]] },
  { name: "Tambda rassa (mutton)", mr: "तांबडा रस्सा", cat: "NONVEG_MAIN", diet: "NONVEG", portion: "200 g", price: 1200, gf: true, halal: true, spice: 3, desc: "Kolhapur's fiery red mutton curry.", recipe: [["Mutton (halal, bone-in)", 150], ["Onion", 50], ["Coconut", 15], ["Sesame", 3], ["Oil", 15], ["Ginger-garlic", 8], [S, 8]] },
  { name: "Pandhra rassa", mr: "पांढरा रस्सा", cat: "NONVEG_MAIN", diet: "NONVEG", portion: "150 ml", price: 500, gf: true, halal: true, spice: 1, desc: "Kolhapur's white mutton broth with coconut and cashew.", recipe: [["Mutton (halal, bone-in)", 20], ["Coconut", 25], ["Cardamom, cashews and almonds", 3], ["Ginger-garlic", 4], [S, 2]] },
  { name: "Alani bhaat", mr: "आळणी भात", cat: "BREAD_RICE", diet: "NONVEG", portion: "180 g", price: 500, gf: true, halal: true, desc: "Rice cooked in chicken stock.", recipe: [["Basmati rice", 70], ["Chicken (halal, curry cut)", 30], ["Ghee", 5], ["Onion", 20], [S, 3]] },
  { name: "Egg masala", mr: "अंडा मसाला", cat: "NONVEG_MAIN", diet: "EGG", portion: "2 eggs + gravy", price: 600, gf: true, spice: 2, desc: "Boiled eggs in onion-tomato masala.", recipe: [["Egg", 2], ["Onion", 50], ["Tomato", 30], ["Oil", 12], [S, 4], ["Ginger-garlic", 5]] },
  { name: "Bhel", mr: "भेळ", cat: "CHAAT", portion: "1 plate", price: 600, diet: "VEGAN", desc: "Puffed rice, sev, onion and tamarind chutney.", recipe: [["Puffed rice (kurmura)", 40], ["Sev", 20], ["Onion", 20], ["Potato", 30], ["Tamarind", 5], ["Jaggery", 5], ["Coriander", 3], [S, 1]] },
  { name: "Pani puri", mr: "पाणी पुरी", cat: "CHAAT", portion: "6 puris", price: 600, diet: "VEGAN", spice: 2, desc: "Crisp puris with spiced water, peas and potato.", recipe: [["Pani puri puris", 6], ["White vatana (dried peas)", 25], ["Potato", 40], ["Tamarind", 5], ["Jaggery", 5], [S, 2], ["Coriander", 4]] },
];

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword || adminPassword.length < 12) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in .env");
  await db.user.upsert({
    where: { email: adminEmail },
    update: { role: "ADMIN" },
    create: { email: adminEmail, name: "Mela Admin", role: "ADMIN", passwordHash: await bcrypt.hash(adminPassword, 12) },
  });

  const ing = new Map<string, string>();
  for (const [name, unit, pricePence, allergens] of INGREDIENTS) {
    const row = await db.ingredient.upsert({ where: { name }, update: {}, create: { name, unit, pricePence, allergens } });
    ing.set(name, row.id);
  }

  const dish = new Map<string, string>();
  for (const d of DISHES) {
    const item = await db.menuItem.upsert({
      where: { name: d.name },
      update: {},
      create: {
        name: d.name, nameMr: d.mr, description: d.desc, category: d.cat, diet: d.diet ?? "VEG", portion: d.portion,
        defaultPricePence: d.price, spiceLevel: d.spice ?? 1, isGlutenFree: !!d.gf, isJainOption: !!d.jain, isFasting: !!d.fast, isHalal: !!d.halal,
      },
    });
    dish.set(d.name, item.id);
    for (const [ingName, quantity] of d.recipe) {
      const ingredientId = ing.get(ingName);
      if (!ingredientId) throw new Error(`Unknown ingredient ${ingName} in ${d.name}`);
      await db.recipeLine.upsert({
        where: { menuItemId_ingredientId: { menuItemId: item.id, ingredientId } },
        update: {},
        create: { menuItemId: item.id, ingredientId, quantity },
      });
    }
  }

  const venueA = await upsertVenue({ name: "Fordbridge Centre", addressLine1: "Clarendon Road", city: "Ashford", postcode: "TW15 2QA", capacity: 120, kitchen: "FULL", notes: "Council hall with a full catering kitchen. Book two weeks ahead; finish by 22:30." });
  await upsertVenue({ name: "St Dunstan's Church Hall", addressLine1: "Feltham Hill Road", city: "Feltham", postcode: "TW13 4JY", capacity: 60, kitchen: "WELL_EQUIPPED", notes: "Larger modern kitchen in the Church Hall. Confirm meat is allowed." });

  const lunch = ["Chapati", "Jowar bhakri", "Varan (dal) with ghee", "Plain rice", "Masale bhaat", "Pithla", "Bharli vangi", "Alu vadi", "Koshimbir", "Thecha", "Papad", "Solkadhi"];
  await upsertFestival({
    slug: "makar-sankranti-thali-mela-2027", title: "Makar Sankranti Thali Mela", titleMr: "मकर संक्रांत थाळी मेळा", theme: "Makar Sankranti",
    tagline: "तिळगुळ घ्या, गोड गोड बोला – unlimited Marathi thali to start the year",
    description: "Celebrate Sankranti with a home-cooked, unlimited Maharashtrian thali served pangat-style on steel thalis. Bhakri, varan bhaat, bharli vangi, pithla and more, finished with puran poli and tilgul for every guest. Limited seats in two sittings.",
    venueId: venueA, start: "2027-01-16T12:00:00Z", end: "2027-01-16T16:30:00Z", lunch, sweets: ["Puran poli"],
  }, dish);
  await upsertFestival({
    slug: "gudi-padwa-marathi-mela-2027", title: "Gudi Padwa Marathi Food Mela", titleMr: "गुढीपाडवा मराठी खाद्य मेळा", theme: "Gudi Padwa",
    tagline: "नववर्षाच्या हार्दिक शुभेच्छा – a Marathi New Year feast",
    description: "Welcome the Marathi New Year with shrikhand-puri, puran poli and a full unlimited thali. Rangoli at the door, a gudi on the stage and Marathi music in the background. Non-veg add-on: Kolhapuri tambda and pandhra rassa with alani bhaat.",
    venueId: venueA, start: "2027-04-10T11:00:00Z", end: "2027-04-10T15:30:00Z", lunch, sweets: ["Shrikhand", "Puran poli"], nonveg: true, chaat: true, fasting: true,
  }, dish);
  // Loyalty scheme "Mela Mitra" with three tiers
  await db.loyaltyScheme.upsert({ where: { id: 1 }, update: {}, create: { id: 1, enabled: true, name: "Mela Mitra", nameMr: "मेळा मित्र", pointsPerPound: 10, pointValuePence: 1, minRedeemPoints: 200, maxRedeemPercent: 50, expiryMonths: 12, welcomeBonus: 100 } });
  if ((await db.loyaltyTier.count()) === 0) {
    await db.loyaltyTier.createMany({ data: [
      { name: "Mitra", minLifetimePoints: 0, multiplier: 1, perks: "Earn 10 points per £1", color: "#f2b705" },
      { name: "Sakha", minLifetimePoints: 1500, multiplier: 1.1, perks: "10% more points, early access to festival booking", color: "#d9600b" },
      { name: "Rasik", minLifetimePoints: 4000, multiplier: 1.25, perks: "25% more points, a free festival sweet box each Diwali", color: "#7a1f2b" },
    ] });
  }
  // Sample offers
  if ((await db.offer.count()) === 0) {
    await db.offer.createMany({ data: [
      { name: "Early bird", description: "10% off when you book 21+ days ahead", kind: "PERCENT", value: 10, bookBeforeDays: 21, maxDiscountPence: 2000, maxUsesPerUser: 10 },
      { name: "Family and friends", description: "10% off bookings of 6 or more seats", kind: "PERCENT", value: 10, minSeats: 6, maxUsesPerUser: 10 },
      { name: "Welcome thali", description: "15% off your first booking", code: "SWAGAT15", kind: "PERCENT", value: 15, newCustomersOnly: true, maxDiscountPence: 1500 },
      { name: "Sankranti special", description: "£5 off orders over £50", code: "TILGUL5", kind: "FIXED", value: 500, minSubtotalPence: 5000, maxUses: 100 },
    ] });
  }
  console.log("Seeded: admin, %d ingredients, %d dishes, 2 venues, 2 festivals, loyalty scheme, 4 offers", INGREDIENTS.length, DISHES.length);

  async function upsertVenue(v: { name: string; addressLine1: string; city: string; postcode: string; capacity: number; kitchen: string; notes: string }) {
    const found = await db.venue.findFirst({ where: { name: v.name } });
    return (found ?? (await db.venue.create({ data: v }))).id;
  }
}

async function upsertFestival(
  f: { slug: string; title: string; titleMr: string; theme: string; tagline: string; description: string; venueId: string; start: string; end: string; lunch: string[]; sweets: string[]; nonveg?: boolean; chaat?: boolean; fasting?: boolean },
  dish: Map<string, string>,
) {
  if (await db.festival.findUnique({ where: { slug: f.slug } })) return;
  const start = new Date(f.start);
  const end = new Date(f.end);
  const firstSitting = new Date(start.getTime() + 30 * 60000);
  const secondSitting = new Date(firstSitting.getTime() + 2 * 3600000);
  const menu: { menuItemId: string; section: string; included: boolean; pricePence?: number; portionsPerGuest: number; sortOrder: number }[] = [];
  const ppg = (n: string) => (n === "Chapati" ? 2 : n === "Plain rice" || n === "Varan (dal) with ghee" ? 1.2 : 1);
  f.lunch.forEach((n, i) => menu.push({ menuItemId: dish.get(n)!, section: "LUNCH", included: true, portionsPerGuest: ppg(n), sortOrder: i }));
  f.sweets.forEach((n, i) => menu.push({ menuItemId: dish.get(n)!, section: "SWEETS", included: true, portionsPerGuest: f.sweets.length > 1 ? 0.6 : 1, sortOrder: i }));
  if (f.nonveg) ["Tambda rassa (mutton)", "Pandhra rassa", "Alani bhaat"].forEach((n, i) => menu.push({ menuItemId: dish.get(n)!, section: "NONVEG", included: true, portionsPerGuest: 1, sortOrder: i }));
  if (f.chaat) ["Bhel", "Pani puri"].forEach((n, i) => menu.push({ menuItemId: dish.get(n)!, section: "CHAAT", included: false, pricePence: 700, portionsPerGuest: 0.3, sortOrder: i }));
  if (f.fasting) ["Sabudana khichdi"].forEach((n, i) => menu.push({ menuItemId: dish.get(n)!, section: "FASTING", included: true, portionsPerGuest: 1.2, sortOrder: i }));
  await db.festival.create({
    data: {
      slug: f.slug, title: f.title, titleMr: f.titleMr, theme: f.theme, tagline: f.tagline, description: f.description, status: "PUBLISHED",
      venueId: f.venueId, startsAt: start, endsAt: end, bookingClosesAt: new Date(start.getTime() - 24 * 3600000), maxTicketsPerBooking: 10,
      dressCode: "Traditional wear welcome: nauvari, paithani, kurta and pheta",
      cancellationPolicy: "Full refund up to 7 days before the event. After that, tickets can be transferred to someone else but not refunded.",
      terms: [
        "1. Your ticket is for the sitting you choose. Please arrive on time; sittings last about 90 minutes.",
        "2. The thali is unlimited for the dishes it includes, served at your table. Please don't take food away from the buffet.",
        "3. Many dishes contain peanuts, sesame, mustard, milk or gluten. Tell us about allergies when booking. Our kitchen handles all 14 allergens, so we can't guarantee any dish is free from traces.",
        "4. Non-veg dishes are cooked and served separately. All meat is halal.",
        "5. Children under 16 must be with an adult. Under 4s eat free without a ticket.",
        "6. Photos may be taken at the event for our social media. Tell a team member if you'd rather not appear.",
        "7. We may change a dish if an ingredient is unavailable, keeping the menu as close as we can.",
      ].join("\n"),
      instructions: [
        "Arrive 10 minutes before your sitting and show your booking reference at the door.",
        "Parking: free car park at the venue; please don't block neighbours' driveways.",
        "Seating is on chairs at long tables (pangat style). Tell us if you need step-free access.",
        "Traditional wear is welcome but never required.",
        "Questions on the day: call the number in your confirmation.",
      ].join("\n"),
      sittings: { create: [
        { label: "First sitting", startsAt: firstSitting, endsAt: new Date(firstSitting.getTime() + 90 * 60000), capacity: 45 },
        { label: "Second sitting", startsAt: secondSitting, endsAt: new Date(Math.min(end.getTime(), secondSitting.getTime() + 90 * 60000)), capacity: 45 },
      ] },
      ticketTypes: { create: [
        { name: "Adult unlimited veg thali", kind: "ADMISSION", offering: "LUNCH", portionFactor: 1, pricePence: 3000, maxPerBooking: 10, sortOrder: 0 },
        { name: "Child (4–11) unlimited veg thali", description: "Under 4s eat free and don't need a ticket.", kind: "ADMISSION", offering: "LUNCH", portionFactor: 0.5, pricePence: 1500, maxPerBooking: 8, sortOrder: 1 },
        ...(f.fasting ? [{ name: "Upvas (fasting) thali", description: "Sabudana khichdi and fasting dishes, no grains, onion or garlic", kind: "ADMISSION", offering: "FASTING", capacity: 15, portionFactor: 1, pricePence: 2200, maxPerBooking: 6, sortOrder: 2 }] : []),
        ...(f.nonveg ? [{ name: "Non-veg add-on", description: "Tambda and pandhra rassa with alani bhaat, per person", kind: "ADDON", offering: "NONVEG", capacity: 25, portionFactor: 1, pricePence: 900, maxPerBooking: 10, sortOrder: 3 }] : []),
      ] },
      menuItems: { create: menu },
    },
  });
}

main()
  .then(() => seedDefaultSlides(db))
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
