// The 14 allergens that UK food law requires businesses to declare.
export const ALLERGENS = [
  { code: "CELERY", label: "Celery" },
  { code: "GLUTEN", label: "Cereals containing gluten" },
  { code: "CRUSTACEANS", label: "Crustaceans" },
  { code: "EGGS", label: "Eggs" },
  { code: "FISH", label: "Fish" },
  { code: "LUPIN", label: "Lupin" },
  { code: "MILK", label: "Milk" },
  { code: "MOLLUSCS", label: "Molluscs" },
  { code: "MUSTARD", label: "Mustard" },
  { code: "NUTS", label: "Tree nuts" },
  { code: "PEANUTS", label: "Peanuts" },
  { code: "SESAME", label: "Sesame" },
  { code: "SOYA", label: "Soya" },
  { code: "SULPHITES", label: "Sulphur dioxide and sulphites" },
] as const;

export type AllergenCode = (typeof ALLERGENS)[number]["code"];
const CODES = new Set<string>(ALLERGENS.map((a) => a.code));

export function parseAllergens(csv: string | null | undefined): AllergenCode[] {
  if (!csv) return [];
  return csv
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s): s is AllergenCode => CODES.has(s));
}

export function serializeAllergens(codes: Iterable<string>): string {
  return [...new Set([...codes].map((c) => c.toUpperCase()).filter((c) => CODES.has(c)))].sort().join(",");
}

export function allergenLabel(code: string): string {
  return ALLERGENS.find((a) => a.code === code)?.label ?? code;
}

/** A dish contains every allergen of every ingredient in its recipe. */
export function dishAllergens(ingredientAllergenCsvs: string[]): AllergenCode[] {
  const all = new Set<AllergenCode>();
  for (const csv of ingredientAllergenCsvs) for (const a of parseAllergens(csv)) all.add(a);
  return [...all].sort();
}
