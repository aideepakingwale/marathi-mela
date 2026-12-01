import type { Festival } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, Select, SubmitButton, TextArea } from "@/components/form";
import { utcToLondonLocal } from "@/lib/time";
import { saveFestivalAction } from "../festival-actions";

const LABELS = {
  title: "Title", slug: "Web address", description: "Description", venueId: "Venue", startsAt: "Starts", endsAt: "Ends",
  bookingOpensAt: "Booking opens", bookingClosesAt: "Booking closes", maxTicketsPerBooking: "Seats per booking", refillFactor: "Refill factor",
};

export function FestivalForm({ festival, venues }: { festival?: Festival; venues: { id: string; name: string; capacity: number }[] }) {
  return (
    <ActionForm action={saveFestivalAction} labels={LABELS} className="card card-kath p-6 space-y-5">
      <input type="hidden" name="id" value={festival?.id ?? ""} />
      <fieldset className="space-y-4">
        <legend className="text-xl font-display text-maroon">The event</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="title" label="Festival title" defaultValue={festival?.title} required placeholder="Gudi Padwa Marathi Food Mela" />
          <Field name="titleMr" label="Title in Marathi" defaultValue={festival?.titleMr ?? ""} lang="mr" placeholder="गुढीपाडवा मराठी खाद्य मेळा" />
          <Field name="slug" label="Web address" hint="marathimela…/festivals/this-part" defaultValue={festival?.slug} required placeholder="gudi-padwa-2027" />
          <Field name="theme" label="Theme or occasion" defaultValue={festival?.theme ?? ""} placeholder="Gudi Padwa" />
        </div>
        <Field name="tagline" label="Tagline" defaultValue={festival?.tagline ?? ""} />
        <TextArea name="description" label="Description" rows={5} defaultValue={festival?.description} hint="What guests will experience" />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-xl font-display text-maroon">Venue and dates (London time)</legend>
        <Select name="venueId" label="Venue" defaultValue={festival?.venueId} options={[{ value: "", label: "Choose a venue…" }, ...venues.map((v) => ({ value: v.id, label: `${v.name} (seats ${v.capacity})` }))]} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="startsAt" label="Starts" type="datetime-local" defaultValue={utcToLondonLocal(festival?.startsAt)} required />
          <Field name="endsAt" label="Ends" type="datetime-local" defaultValue={utcToLondonLocal(festival?.endsAt)} required />
          <Field name="bookingOpensAt" label="Booking opens (optional)" type="datetime-local" defaultValue={utcToLondonLocal(festival?.bookingOpensAt)} hint="Empty = open now" />
          <Field name="bookingClosesAt" label="Booking closes (optional)" type="datetime-local" defaultValue={utcToLondonLocal(festival?.bookingClosesAt)} hint="Empty = at the start" />
          <Field name="maxTicketsPerBooking" label="Most seats per booking" type="number" min={1} max={50} defaultValue={festival?.maxTicketsPerBooking ?? 10} />
          <Field name="refillFactor" label="Refill factor for planning" type="number" step="0.05" min={1} max={3} defaultValue={festival?.refillFactor ?? 1.3} hint="1.3 = cook 30% extra for unlimited refills" />
        </div>
        <Checkbox name="isUnlimited" label="Unlimited thali (refills at the table)" defaultChecked={festival?.isUnlimited ?? true} />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-xl font-display text-maroon">Terms and guest instructions</legend>
        <Field name="dressCode" label="Dress code (optional)" defaultValue={festival?.dressCode ?? ""} />
        <TextArea name="cancellationPolicy" label="Cancellation policy" rows={2} defaultValue={festival?.cancellationPolicy ?? ""} />
        <TextArea name="terms" label="Terms and conditions for this event" rows={7} defaultValue={festival?.terms ?? ""} hint="Guests must accept these to book. One point per line." />
        <TextArea name="instructions" label="Guest instructions" rows={5} defaultValue={festival?.instructions ?? ""} hint="Arrival, parking, access, what to bring. Shown on the confirmation. One per line." />
      </fieldset>

      <Select name="status" label="Status" defaultValue={festival?.status ?? "DRAFT"} options={[
        { value: "DRAFT", label: "Draft (not visible)" }, { value: "PUBLISHED", label: "Published (open for booking)" },
        { value: "CANCELLED", label: "Cancelled" }, { value: "COMPLETED", label: "Completed" },
      ]} hint="Publish once sittings, tickets and the menu are set" />
      <SubmitButton>{festival ? "Save festival" : "Create festival"}</SubmitButton>
    </ActionForm>
  );
}
