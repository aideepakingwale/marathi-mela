import type { HeroSlide } from "@prisma/client";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, Select, SubmitButton, TextArea } from "@/components/form";
import { saveSlideAction } from "../slide-actions";

const LABELS = { title: "Headline", eyebrow: "Marathi line", subtitle: "Text", points: "Key points", ctaHref: "First button", cta2Href: "Second button", festivalId: "Festival", sortOrder: "Order" };

export const THEMES = [
  { value: "rani", label: "Rani khun (pink)" },
  { value: "paithani", label: "Paithani purple" },
  { value: "hirva", label: "Hirva checks (green)" },
  { value: "kali", label: "Kali chandrakala (black)" },
  { value: "morpankhi", label: "Mor-pankhi (peacock teal)" },
  { value: "maroon", label: "Maroon checks" },
];

export const BADGES = [
  { value: "", label: "No menu badge" },
  { value: "VEG", label: "Veg thali (green veg mark)" },
  { value: "NONVEG", label: "Non-veg (brown non-veg mark)" },
  { value: "FASTING", label: "Upvas / fasting" },
  { value: "CHAAT", label: "Chaat counter" },
];

export function SlideForm({ slide, festivals }: { slide?: HeroSlide; festivals: { id: string; title: string }[] }) {
  return (
    <ActionForm action={saveSlideAction} labels={LABELS} className="card card-kath p-6 pt-8 space-y-5">
      <input type="hidden" name="id" value={slide?.id ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="eyebrow" label="Marathi line above the headline" lang="mr" defaultValue={slide?.eyebrow ?? ""} placeholder="घरगुती चव, सणासुदीचा थाट" hint="Shown in calligraphy" />
        <Select name="theme" label="Woven background" defaultValue={slide?.theme ?? "rani"} options={THEMES} />
        <Select name="badge" label="Menu badge" defaultValue={slide?.badge ?? ""} options={BADGES} hint="Shows which menu this slide is about" />
      </div>
      <Field name="title" label="Headline" defaultValue={slide?.title} required placeholder="Maharashtrian food festivals, cooked at *home*" hint="Wrap one word in *stars* to write it in calligraphy" />
      <TextArea name="subtitle" label="Text" rows={2} defaultValue={slide?.subtitle ?? ""} />
      <TextArea name="points" label="Key points (one per line, up to 4)" rows={4} defaultValue={slide?.points ?? ""} hint="Short, for example: Unlimited refills" />
      <Select name="festivalId" label="Link to a festival (optional)" defaultValue={slide?.festivalId ?? ""} hint="Linked slides show the festival's date and seats, and the first button books it"
        options={[{ value: "", label: "Not linked" }, ...festivals.map((f) => ({ value: f.id, label: f.title }))]} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="ctaLabel" label="First button label" defaultValue={slide?.ctaLabel ?? ""} placeholder="See upcoming festivals" />
        <Field name="ctaHref" label="First button link" defaultValue={slide?.ctaHref ?? ""} placeholder="/festivals" />
        <Field name="cta2Label" label="Second button label" defaultValue={slide?.cta2Label ?? ""} placeholder="Meet our cook" />
        <Field name="cta2Href" label="Second button link" defaultValue={slide?.cta2Href ?? ""} placeholder="/our-cook" />
        <Field name="sortOrder" label="Order" type="number" min={0} defaultValue={slide?.sortOrder ?? 0} />
        <div className="self-end pb-2"><Checkbox name="active" label="Show on the home page" defaultChecked={slide?.active ?? true} /></div>
      </div>
      <SubmitButton>{slide ? "Save slide" : "Create slide"}</SubmitButton>
    </ActionForm>
  );
}
