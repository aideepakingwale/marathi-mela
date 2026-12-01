import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { IngredientForm } from "../ingredient-form";
import { deleteIngredientAction } from "../../catalogue-actions";

export default async function EditIngredientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const ingredient = await db.ingredient.findUnique({ where: { id }, include: { recipeLines: { include: { menuItem: { select: { id: true, name: true } } } } } });
  if (!ingredient) notFound();
  return (
    <div className="space-y-6 max-w-3xl">
      <Link href="/admin/ingredients" className="text-sm underline text-muted">← Ingredients</Link>
      <h1 className="text-3xl">{ingredient.name}</h1>
      <IngredientForm ingredient={ingredient} />
      {ingredient.recipeLines.length > 0 && (
        <p className="text-sm">Used in: {ingredient.recipeLines.map((r, i) => (
          <span key={r.id}>{i > 0 && ", "}<Link className="underline" href={`/admin/menu/${r.menuItem.id}`}>{r.menuItem.name}</Link></span>
        ))}</p>
      )}
      <form action={deleteIngredientAction}>
        <input type="hidden" name="id" value={ingredient.id} />
        <button className="btn btn-danger btn-sm">{ingredient.recipeLines.length ? "Mark as not in use" : "Delete ingredient"}</button>
      </form>
    </div>
  );
}
