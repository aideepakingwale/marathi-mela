import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { allergenLabel, dishAllergens } from "@/lib/allergens";
import { portionCostPence } from "@/lib/pricing";
import { formatPence } from "@/lib/money";
import { ActionForm } from "@/components/action-form";
import { Field, Select, SubmitButton } from "@/components/form";
import { MenuItemForm } from "../menu-item-form";
import { MediaManager } from "@/components/media-manager";
import { addRecipeLineAction, deleteMenuItemAction, removeRecipeLineAction } from "../../catalogue-actions";

const unitWord = (u: string) => (u === "EACH" ? "pcs" : u === "LITRE" ? "ml" : "g");

export default async function EditMenuItemPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [item, ingredients] = await Promise.all([
    db.menuItem.findUnique({ where: { id }, include: { recipeLines: { include: { ingredient: true }, orderBy: { ingredient: { name: "asc" } } }, _count: { select: { festivalItems: true } }, media: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] } } }),
    db.ingredient.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);
  if (!item) notFound();
  const cost = portionCostPence(item.recipeLines);
  const allergens = dishAllergens(item.recipeLines.map((r) => r.ingredient.allergens));

  return (
    <div className="space-y-8 max-w-4xl">
      <Link href="/admin/menu" className="text-sm underline text-muted">← Menu items</Link>
      <h1 className="text-3xl">{item.name} {item.nameMr && <span lang="mr" className="text-xl text-saffron">{item.nameMr}</span>}</h1>

      <section>
        <h2 className="text-2xl mb-3">Recipe (per portion: {item.portion ?? "one portion"})</h2>
        <div className="grid gap-4 sm:grid-cols-3 mb-4">
          <div className="card p-4"><p className="text-sm text-muted">Ingredient cost per portion</p><p className="text-2xl font-bold">{formatPence(Math.round(cost))}</p></div>
          <div className="card p-4"><p className="text-sm text-muted">Food cost at {formatPence(item.defaultPricePence)}</p><p className="text-2xl font-bold">{item.defaultPricePence ? `${Math.round((cost / item.defaultPricePence) * 100)}%` : "–"}</p></div>
          <div className="card p-4"><p className="text-sm text-muted">Allergens</p><p className="font-semibold">{allergens.map(allergenLabel).join(", ") || "None listed"}</p></div>
        </div>
        <div className="overflow-x-auto card">
          <table className="table">
            <thead><tr><th>Ingredient</th><th>Quantity</th><th>Cost</th><th></th></tr></thead>
            <tbody>
              {item.recipeLines.map((r) => (
                <tr key={r.id}>
                  <td><Link className="underline" href={`/admin/ingredients/${r.ingredient.id}`}>{r.ingredient.name}</Link></td>
                  <td>{r.quantity} {unitWord(r.ingredient.unit)}</td>
                  <td>{formatPence(Math.round(portionCostPence([r]) * 100) / 100)}</td>
                  <td><form action={removeRecipeLineAction}><input type="hidden" name="id" value={r.id} /><button className="text-sm underline text-[#a3122a]">Remove</button></form></td>
                </tr>
              ))}
              {!item.recipeLines.length && <tr><td colSpan={4} className="text-muted">No ingredients yet. Add them below.</td></tr>}
            </tbody>
          </table>
        </div>
        <ActionForm action={addRecipeLineAction} className="mt-4 card p-4 grid gap-3 sm:grid-cols-[2fr_1fr_auto] items-end" resetOnSuccess labels={{ ingredientId: "Ingredient", quantity: "Quantity" }}>
          <input type="hidden" name="menuItemId" value={item.id} />
          <Select name="ingredientId" label="Ingredient" options={[{ value: "", label: "Choose…" }, ...ingredients.map((i) => ({ value: i.id, label: `${i.name} (${unitWord(i.unit)})` }))]} />
          <Field name="quantity" label="Quantity per portion" type="number" step="0.01" min="0" />
          <SubmitButton className="btn btn-primary">Add or update</SubmitButton>
        </ActionForm>
      </section>

      <MediaManager title="Photos and videos" media={item.media} menuItemId={item.id} />

      <section>
        <h2 className="text-2xl mb-3">Details</h2>
        <MenuItemForm item={item} />
      </section>
      <form action={deleteMenuItemAction}>
        <input type="hidden" name="id" value={item.id} />
        <button className="btn btn-danger btn-sm">{item._count.festivalItems ? "Mark as unavailable" : "Delete dish"}</button>
      </form>
    </div>
  );
}
