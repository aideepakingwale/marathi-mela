export const MENU_CATEGORIES = [
  { value: "BREAKFAST", label: "Breakfast and snacks", mr: "नाश्ता" },
  { value: "VEG_MAIN", label: "Vegetarian mains", mr: "भाजी" },
  { value: "NONVEG_MAIN", label: "Non-veg mains", mr: "मांसाहारी" },
  { value: "BREAD_RICE", label: "Breads and rice", mr: "पोळी-भात" },
  { value: "SIDE", label: "Sides and chutneys", mr: "चटणी-कोशिंबीर" },
  { value: "SWEET", label: "Sweets", mr: "गोड" },
  { value: "CHAAT", label: "Chaat", mr: "चाट" },
  { value: "FASTING", label: "Fasting (upvas)", mr: "उपवास" },
  { value: "DRINK", label: "Drinks", mr: "पेय" },
] as const;

export const FESTIVAL_SECTIONS = [
  { value: "BREAKFAST", label: "Marathi Nashta", mr: "नाश्ता" },
  { value: "LUNCH", label: "Veg thali", mr: "शाकाहारी थाळी" },
  { value: "NONVEG", label: "Non-veg", mr: "मांसाहारी" },
  { value: "SWEETS", label: "Sweets", mr: "गोड पदार्थ" },
  { value: "CHAAT", label: "Chaat counter", mr: "चाट" },
  { value: "FASTING", label: "Upvas thali", mr: "उपवास थाळी" },
  { value: "DRINKS", label: "Drinks", mr: "पेय" },
] as const;

export const DIETS = [
  { value: "VEG", label: "Vegetarian" },
  { value: "VEGAN", label: "Vegan" },
  { value: "EGG", label: "Contains egg" },
  { value: "NONVEG", label: "Non-vegetarian" },
] as const;

export const FESTIVAL_STATUSES = ["DRAFT", "PUBLISHED", "CANCELLED", "COMPLETED"] as const;
export const BOOKING_STATUSES = ["PENDING_PAYMENT", "CONFIRMED", "CANCELLED", "EXPIRED", "REFUNDED"] as const;
export const UNITS = [
  { value: "KG", label: "per kg (quantity in grams)" },
  { value: "LITRE", label: "per litre (quantity in ml)" },
  { value: "EACH", label: "each (quantity in pieces)" },
] as const;

export const label = <T extends { value: string; label: string }>(list: readonly T[], v: string) =>
  list.find((x) => x.value === v)?.label ?? v;
