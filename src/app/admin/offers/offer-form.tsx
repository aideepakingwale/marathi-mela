import type { Offer } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, Select, SubmitButton, TextArea } from "@/components/form";
import { penceToPoundsInput } from "@/lib/money";
import { utcToLondonLocal } from "@/lib/time";
import { saveOfferAction } from "../marketing-actions";

const LABELS = { name: "Name", code: "Code", value: "Discount", percent: "Percent", amount: "Amount", validUntil: "Ends", minSeats: "Minimum seats", maxUsesPerUser: "Uses per customer" };

export function OfferForm({ offer, festivals }: { offer?: Offer; festivals: { id: string; title: string }[] }) {
  return (
    <ActionForm action={saveOfferAction} labels={LABELS} className="card card-kath p-6 space-y-5">
      <input type="hidden" name="id" value={offer?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="name" label="Offer name" hint="Shown to customers, e.g. Early bird" defaultValue={offer?.name} required />
        <Field name="code" label="Promo code (optional)" hint="Leave empty to apply automatically when the rules match" defaultValue={offer?.code ?? ""} />
      </div>
      <TextArea name="description" label="Description (optional)" rows={2} defaultValue={offer?.description ?? ""} />

      <fieldset className="rounded-xl border border-sand p-4 space-y-4">
        <legend className="px-1 font-semibold">Discount</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <Select name="kind" label="Type" defaultValue={offer?.kind ?? "PERCENT"} options={[
            { value: "PERCENT", label: "Percent off the order" }, { value: "FIXED", label: "Amount off the order" }, { value: "PER_SEAT", label: "Amount off each seat" },
          ]} />
          <Field name="percent" label="Percent (for percent offers)" type="number" min={1} max={100} defaultValue={offer?.kind === "PERCENT" ? offer.value : ""} />
          <Field name="amount" label="Amount £ (for amount offers)" defaultValue={offer && offer.kind !== "PERCENT" ? penceToPoundsInput(offer.value) : ""} />
        </div>
        <Field name="maxDiscount" label="Most it can take off, £ (optional)" defaultValue={penceToPoundsInput(offer?.maxDiscountPence)} className="sm:max-w-xs" />
      </fieldset>

      <fieldset className="rounded-xl border border-sand p-4 space-y-4">
        <legend className="px-1 font-semibold">Who and when</legend>
        <Select name="festivalId" label="Festival" defaultValue={offer?.festivalId ?? ""} options={[{ value: "", label: "Any festival" }, ...festivals.map((f) => ({ value: f.id, label: f.title }))]} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="minSeats" label="Minimum seats" type="number" min={1} defaultValue={offer?.minSeats ?? 1} hint="Group offers, e.g. 6" />
          <Field name="minSubtotal" label="Minimum purchase £ (optional)" defaultValue={offer?.minSubtotalPence ? penceToPoundsInput(offer.minSubtotalPence) : ""} hint="Leave blank for no minimum. Counts tickets before discount and fee" />
          <Field name="bookBeforeDays" label="Early bird: days before" type="number" min={1} defaultValue={offer?.bookBeforeDays ?? ""} hint="Only when booking this many days ahead" />
          <Field name="validFrom" label="Starts (optional)" type="datetime-local" defaultValue={utcToLondonLocal(offer?.validFrom)} />
          <Field name="validUntil" label="Ends (optional)" type="datetime-local" defaultValue={utcToLondonLocal(offer?.validUntil)} />
        </div>
        <Checkbox name="newCustomersOnly" label="First bookings only" defaultChecked={offer?.newCustomersOnly ?? false} />
      </fieldset>

      <fieldset className="rounded-xl border border-sand p-4 space-y-4">
        <legend className="px-1 font-semibold">Limits</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="maxUses" label="Total uses (optional)" type="number" min={1} defaultValue={offer?.maxUses ?? ""} />
          <Field name="maxUsesPerUser" label="Uses per customer" type="number" min={1} defaultValue={offer?.maxUsesPerUser ?? 1} />
        </div>
        <Checkbox name="active" label="Active" defaultChecked={offer?.active ?? true} />
      </fieldset>
      <p className="text-sm text-muted">Only one offer applies per booking: the customer gets the best automatic offer, or their code if it’s better.</p>
      <SubmitButton>{offer ? "Save offer" : "Create offer"}</SubmitButton>
    </ActionForm>
  );
}
