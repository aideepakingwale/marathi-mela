import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { allergenLabel, parseAllergens } from "@/lib/allergens";
import { formatPence } from "@/lib/money";
import { IngredientForm } from "./ingredient-form";

export const metadata = { title: "Ingredients" };

const per = (u: string) => (u === "EACH" ? "each" : u === "LITRE" ? "per litre" : "per kg");

export default async function IngredientsPage() {
  await requireAdmin();
  const items = await db.ingredient.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { recipeLines: true } } } });
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl">Ingredients</h1>
        <p className="text-muted">Prices and allergens here feed every dish’s cost and allergen list. Update prices from your supplier receipts.</p>
      </div>
      <div className="overflow-x-auto card">
        <table className="table">
          <thead><tr><th>Ingredient</th><th>Price</th><th>Allergens</th><th>Used in</th><th>Supplier</th><th></th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className={i.active ? "" : "opacity-50"}>
                <td className="font-semibold">{i.name}</td>
                <td className="whitespace-nowrap">{formatPence(i.pricePence)} {per(i.unit)}</td>
                <td className="text-sm">{parseAllergens(i.allergens).map(allergenLabel).join(", ") || "–"}</td>
                <td>{i._count.recipeLines} dish{i._count.recipeLines === 1 ? "" : "es"}</td>
                <td className="text-sm">{i.supplier ?? "–"}</td>
                <td><Link className="underline" href={`/admin/ingredients/${i.id}`}>Edit</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section>
        <h2 className="text-2xl mb-3">Add an ingredient</h2>
        <IngredientForm />
      </section>
    </div>
  );
}
