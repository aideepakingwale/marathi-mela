import type { Ingredient } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, Select, SubmitButton } from "@/components/form";
import { ALLERGENS, parseAllergens } from "@/lib/allergens";
import { UNITS } from "@/lib/constants";
import { penceToPoundsInput } from "@/lib/money";
import { saveIngredientAction } from "../catalogue-actions";

export function IngredientForm({ ingredient }: { ingredient?: Ingredient }) {
  const selected = new Set(parseAllergens(ingredient?.allergens));
  return (
    <ActionForm action={saveIngredientAction} resetOnSuccess={!ingredient} labels={{ name: "Name", price: "Price", packSize: "Pack size", reorderLevel: "Reorder level", packLabel: "Pack name" }} className="card card-kath p-6 space-y-4">
      <input type="hidden" name="id" value={ingredient?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field name="name" label="Ingredient" defaultValue={ingredient?.name} required className="sm:col-span-1" />
        <Select name="unit" label="Priced" defaultValue={ingredient?.unit ?? "KG"} options={UNITS.map((u) => ({ value: u.value, label: u.label }))} />
        <Field name="price" label="Price (£)" hint="Per kg, litre or piece" defaultValue={penceToPoundsInput(ingredient?.pricePence)} required />
      </div>
      <fieldset className="rounded-xl border border-sand p-4 space-y-3">
        <legend className="px-1 font-semibold">Buying and stock</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="supplier" label="Supplier (optional)" defaultValue={ingredient?.supplier ?? ""} hint="Purchase lists are grouped by supplier" placeholder="e.g. Wing Yip, Asda, local grocer" />
          <Field name="packLabel" label="Pack name (optional)" defaultValue={ingredient?.packLabel ?? ""} placeholder="e.g. 10 kg sack" />
          <Field name="packSize" label="Pack size (optional)" type="number" step="0.001" min="0" defaultValue={ingredient?.packSize ?? ""} hint="In kg, litres or pieces. Purchase amounts round up to whole packs" />
          <Field name="reorderLevel" label="Reorder level (optional)" type="number" step="0.001" min="0" defaultValue={ingredient?.reorderLevel ?? ""} hint="Warn when stock falls to this or below" />
        </div>
        {ingredient && <p className="text-sm text-muted">Stock on hand is changed in <a href="/admin/stock" className="underline">Stock</a>, so every change is recorded.</p>}
      </fieldset>
      <fieldset>
        <legend className="field-label">Allergens it contains</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ALLERGENS.map((a) => (
            <label key={a.code} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="allergens" value={a.code} defaultChecked={selected.has(a.code)} className="h-4 w-4 accent-saffron" />{a.label}
            </label>
          ))}
        </div>
      </fieldset>
      <Checkbox name="active" label="In use" defaultChecked={ingredient?.active ?? true} />
      <SubmitButton>{ingredient ? "Save ingredient" : "Add ingredient"}</SubmitButton>
    </ActionForm>
  );
}
