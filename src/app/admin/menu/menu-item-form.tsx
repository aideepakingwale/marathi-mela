import type { MenuItem } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, Select, SubmitButton, TextArea } from "@/components/form";
import { DIETS, MENU_CATEGORIES } from "@/lib/constants";
import { penceToPoundsInput } from "@/lib/money";
import { saveMenuItemAction } from "../catalogue-actions";

export function MenuItemForm({ item }: { item?: MenuItem }) {
  return (
    <ActionForm action={saveMenuItemAction} labels={{ name: "Name", defaultPrice: "Price" }} className="card card-kath p-6 space-y-4">
      <input type="hidden" name="id" value={item?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Dish name" defaultValue={item?.name} required />
        <Field name="nameMr" label="Name in Marathi" defaultValue={item?.nameMr ?? ""} lang="mr" />
        <Select name="category" label="Category" defaultValue={item?.category ?? "VEG_MAIN"} options={MENU_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))} />
        <Select name="diet" label="Diet" defaultValue={item?.diet ?? "VEG"} options={DIETS.map((d) => ({ value: d.value, label: d.label }))} />
        <Field name="portion" label="Portion" hint="e.g. 150 g, 2 pieces" defaultValue={item?.portion ?? ""} />
        <Field name="defaultPrice" label="Standard price £" hint="Used when sold separately" defaultValue={penceToPoundsInput(item?.defaultPricePence ?? 0)} />
        <Select name="spiceLevel" label="Spice" defaultValue={String(item?.spiceLevel ?? 1)} options={[{ value: "0", label: "Not spicy" }, { value: "1", label: "Mild" }, { value: "2", label: "Medium" }, { value: "3", label: "Hot" }]} />
      </div>
      <TextArea name="description" label="Description for guests" rows={2} defaultValue={item?.description ?? ""} />
      <div className="grid gap-2 sm:grid-cols-3">
        <Checkbox name="isGlutenFree" label="Gluten-free" defaultChecked={item?.isGlutenFree} />
        <Checkbox name="isJainOption" label="Jain option" defaultChecked={item?.isJainOption} />
        <Checkbox name="isFasting" label="Upvas (fasting)" defaultChecked={item?.isFasting} />
        <Checkbox name="isHalal" label="Halal meat" defaultChecked={item?.isHalal} />
        <Checkbox name="active" label="Available" defaultChecked={item?.active ?? true} />
      </div>
      <p className="text-sm text-muted">Allergens are worked out from the recipe’s ingredients, so they’re always in step.</p>
      <SubmitButton>{item ? "Save dish" : "Create dish and add recipe"}</SubmitButton>
    </ActionForm>
  );
}
