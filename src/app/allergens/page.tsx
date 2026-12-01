import { db } from "@/lib/db";
import { ALLERGENS, allergenLabel, dishAllergens } from "@/lib/allergens";
import { DietMark } from "@/components/dish-tags";
import { MENU_CATEGORIES, label } from "@/lib/constants";

export const metadata = { title: "Allergens", description: "Allergen information for every dish we serve." };
export const revalidate = 300;

export default async function AllergensPage() {
  const dishes = await db.menuItem.findMany({
    where: { active: true },
    orderBy: [{ category: "asc" }, { name: "asc" }],
    include: { recipeLines: { select: { ingredient: { select: { allergens: true } } } } },
  });
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 space-y-6">
      <h1 className="text-4xl">Allergen information <span lang="mr" className="text-2xl text-saffron">ॲलर्जी माहिती</span></h1>
      <div className="notice">
        <p>Our dishes are cooked fresh in one kitchen that also handles all 14 major allergens. We separate equipment where we can,
          but <strong>we can&rsquo;t guarantee any dish is free from traces</strong>. Tell us about allergies when you book and speak to our team on the day.</p>
        <p className="mt-2">Many Maharashtrian dishes use <strong>mustard seeds</strong> in the tadka, <strong>peanuts</strong> and <strong>sesame</strong>, and <strong>milk</strong> (ghee, curd).</p>
      </div>
      <div className="overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Dish</th><th>Type</th><th>Contains</th></tr></thead>
          <tbody>
            {dishes.map((d) => {
              const a = dishAllergens(d.recipeLines.map((r) => r.ingredient.allergens));
              return (
                <tr key={d.id}>
                  <td><DietMark diet={d.diet} /> <span className="font-semibold">{d.name}</span> {d.nameMr && <span lang="mr" className="text-muted">{d.nameMr}</span>}</td>
                  <td>{label(MENU_CATEGORIES, d.category)}</td>
                  <td>{a.length ? a.map(allergenLabel).join(", ") : <span className="text-muted">None of the 14 listed</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted">The 14 allergens UK law requires us to declare: {ALLERGENS.map((a) => a.label).join(", ")}.</p>
    </div>
  );
}
