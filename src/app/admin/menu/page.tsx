import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { MENU_CATEGORIES, label } from "@/lib/constants";
import { dishAllergens, allergenLabel } from "@/lib/allergens";
import { portionCostPence } from "@/lib/pricing";
import { formatPence } from "@/lib/money";
import { DietMark } from "@/components/dish-tags";

export const metadata = { title: "Menu items" };
export const dynamic = "force-dynamic";

export default async function MenuPage() {
  await requireAdmin();
  const items = await db.menuItem.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
    include: { recipeLines: { include: { ingredient: true } }, _count: { select: { festivalItems: true } } },
  });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl">Menu items</h1>
          <p className="text-muted">The master list of dishes. Each festival picks from here.</p>
        </div>
        <Link href="/admin/menu/new" className="btn btn-primary">Add a dish</Link>
      </div>
      <div className="overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Dish</th><th>Category</th><th>Portion</th><th>Cost per portion</th><th>Price</th><th>Allergens</th><th>Festivals</th><th></th></tr></thead>
          <tbody>
            {items.map((i) => {
              const cost = portionCostPence(i.recipeLines);
              const allergens = dishAllergens(i.recipeLines.map((r) => r.ingredient.allergens));
              return (
                <tr key={i.id} className={i.active ? "" : "opacity-50"}>
                  <td><span className="inline-flex items-center gap-2 font-semibold"><DietMark diet={i.diet} />{i.name}</span>{i.nameMr && <span lang="mr" className="block text-sm text-muted">{i.nameMr}</span>}</td>
                  <td className="text-sm">{label(MENU_CATEGORIES, i.category)}</td>
                  <td className="text-sm">{i.portion}</td>
                  <td>{i.recipeLines.length ? formatPence(Math.round(cost)) : <span className="text-[#a3122a] text-sm">No recipe</span>}</td>
                  <td>{formatPence(i.defaultPricePence)}{i.defaultPricePence > 0 && cost > 0 && <span className="block text-xs text-muted">{Math.round((cost / i.defaultPricePence) * 100)}% food cost</span>}</td>
                  <td className="text-xs">{allergens.map(allergenLabel).join(", ") || "–"}</td>
                  <td>{i._count.festivalItems}</td>
                  <td><Link className="underline" href={`/admin/menu/${i.id}`}>Edit</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
