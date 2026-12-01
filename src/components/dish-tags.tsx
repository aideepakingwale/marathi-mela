import { allergenLabel } from "@/lib/allergens";

export function DietMark({ diet }: { diet: string }) {
  // Indian food-label convention: green square-dot for veg, brown for non-veg.
  const nonVeg = diet === "NONVEG" || diet === "EGG";
  const color = nonVeg ? "#7a3b12" : "#2f6b3a";
  const label = diet === "NONVEG" ? "Non-vegetarian" : diet === "EGG" ? "Contains egg" : diet === "VEGAN" ? "Vegan" : "Vegetarian";
  return (
    <span title={label} className="inline-flex items-center justify-center h-4 w-4 border-2 rounded-[2px] shrink-0" style={{ borderColor: color }}>
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function DishFlags({ item }: { item: { diet: string; isGlutenFree: boolean; isJainOption: boolean; isFasting: boolean; isHalal: boolean; spiceLevel: number } }) {
  const flags: [boolean, string, string][] = [
    [item.diet === "VEGAN", "Vegan", "bg-leaf-light text-leaf"],
    [item.isGlutenFree, "Gluten-free", "bg-turmeric-light text-ink"],
    [item.isJainOption, "Jain option", "bg-leaf-light text-leaf"],
    [item.isFasting, "Upvas", "bg-saffron-light text-saffron"],
    [item.isHalal, "Halal", "bg-sand text-ink"],
  ];
  return (
    <span className="inline-flex flex-wrap gap-1">
      {flags.filter(([on]) => on).map(([, t, c]) => <span key={t} className={`badge ${c}`}>{t}</span>)}
      {item.spiceLevel > 0 && <span className="badge bg-white border border-sand" title={`Spice level ${item.spiceLevel} of 3`}>{"🌶".repeat(item.spiceLevel)}<span className="sr-only">Spice level {item.spiceLevel} of 3</span></span>}
    </span>
  );
}

export function AllergenList({ codes }: { codes: string[] }) {
  if (!codes.length) return <span className="text-xs text-muted">No listed allergens in recipe</span>;
  return <span className="text-xs text-muted">Contains: <strong className="text-ink">{codes.map(allergenLabel).join(", ")}</strong></span>;
}
