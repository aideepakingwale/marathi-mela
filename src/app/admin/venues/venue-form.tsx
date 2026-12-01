import type { Venue } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, Select, SubmitButton, TextArea } from "@/components/form";
import { saveVenueAction } from "../catalogue-actions";

const LABELS = { name: "Name", addressLine1: "Address", city: "Town", postcode: "Postcode", capacity: "Capacity", mapUrl: "Map link" };

export function VenueForm({ venue }: { venue?: Venue }) {
  return (
    <ActionForm action={saveVenueAction} labels={LABELS} className="card card-kath p-6 space-y-4">
      <input type="hidden" name="id" value={venue?.id ?? ""} />
      <Field name="name" label="Venue name" defaultValue={venue?.name} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="addressLine1" label="Address line 1" defaultValue={venue?.addressLine1} required />
        <Field name="addressLine2" label="Address line 2 (optional)" defaultValue={venue?.addressLine2 ?? ""} />
        <Field name="city" label="Town" defaultValue={venue?.city} required />
        <Field name="postcode" label="Postcode" defaultValue={venue?.postcode} required />
        <Field name="capacity" label="Seated capacity" type="number" min={1} defaultValue={venue?.capacity ?? 60} required />
        <Select name="kitchen" label="Kitchen" defaultValue={venue?.kitchen ?? "FULL"} options={[
          { value: "FULL", label: "Full catering kitchen" }, { value: "WELL_EQUIPPED", label: "Well equipped" }, { value: "BASIC", label: "Small or basic (reheat only)" },
        ]} />
      </div>
      <Checkbox name="meatAllowed" label="Meat and fish are allowed at this venue" defaultChecked={venue?.meatAllowed ?? true} />
      <Field name="mapUrl" label="Map link (optional)" type="url" defaultValue={venue?.mapUrl ?? ""} placeholder="https://maps.google.com/…" />
      <TextArea name="notes" label="Notes for the team (optional)" hint="Parking, access, hall rules, contact" defaultValue={venue?.notes ?? ""} />
      <SubmitButton>{venue ? "Save venue" : "Add venue"}</SubmitButton>
    </ActionForm>
  );
}
