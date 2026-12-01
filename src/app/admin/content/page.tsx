import Link from "next/link";
import type { ReactNode } from "react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getContent, type SectionKey } from "@/lib/site-content";
import { formatDateTime } from "@/lib/time";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, SubmitButton, TextArea } from "@/components/form";
import { resetContentAction, saveContentAction } from "../content-actions";

export const metadata = { title: "Site content" };
export const dynamic = "force-dynamic";

const TABS: { key: SectionKey; label: string; about: string }[] = [
  { key: "general", label: "General", about: "Site name, taglines, announcement bar, footer, contact and social links, search engine description." },
  { key: "home", label: "Home page", about: "Show or hide each home page section and edit its headings, cards, booking steps, FAQ and closing call to action." },
  { key: "carousel", label: "Slider settings", about: "Autoplay and timing for the home slider. The slides themselves are in Home slides." },
  { key: "ourCook", label: "Our cook", about: "The cook's profile page: story, numbers, cuisines, strengths, training and brand." },
  { key: "legal", label: "Legal pages", about: "Booking terms and privacy notice." },
];

/** Existing rows plus spare blank rows, up to the maximum. */
const pad = <T,>(list: T[], blank: T, spare: number, max: number) => [...list, ...Array.from({ length: Math.max(0, Math.min(spare, max - list.length)) }, () => blank)];

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="card card-kath p-5 pt-7 space-y-4">
      <legend className="sr-only">{title}</legend>
      <div><h2 className="text-xl">{title}</h2>{hint && <p className="text-sm text-muted">{hint}</p>}</div>
      {children}
    </fieldset>
  );
}

const ACCENT_HINT = "Wrap one word in *stars* to write it in calligraphy";

export default async function ContentPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const { tab: t } = await searchParams;
  const tab = (TABS.find((x) => x.key === t)?.key ?? "general") as SectionKey;
  const row = await db.siteContent.findUnique({ where: { key: tab }, select: { updatedAt: true } });

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-3xl">Site <em>content</em></h1>
        <p className="text-muted">Edit the words and settings on the public site. Changes appear as soon as you save.</p>
      </div>
      <nav className="flex flex-wrap gap-2" aria-label="Content sections">
        {TABS.map((x) => (
          <Link key={x.key} href={`/admin/content?tab=${x.key}`} aria-current={x.key === tab ? "page" : undefined}
            className={`btn btn-sm ${x.key === tab ? "btn-primary" : "btn-ghost"}`}>{x.label}</Link>
        ))}
      </nav>
      <p className="text-sm text-muted">{TABS.find((x) => x.key === tab)!.about} {row ? `Last saved ${formatDateTime(row.updatedAt)}.` : "Showing the original text."}</p>

      {tab === "general" && <GeneralForm />}
      {tab === "home" && <HomeForm />}
      {tab === "carousel" && <CarouselForm />}
      {tab === "ourCook" && <OurCookForm />}
      {tab === "legal" && <LegalForm />}

      {row && (
        <details className="pt-2">
          <summary className="cursor-pointer text-sm underline text-[#a3122a]">Restore the original text for this tab…</summary>
          <form action={resetContentAction} className="mt-2 space-y-2 p-3 rounded-lg bg-cream max-w-md">
            <input type="hidden" name="section" value={tab} />
            <label className="flex gap-2 text-sm"><input type="checkbox" name="confirm" required /> Discard every change saved in this tab</label>
            <button className="btn btn-danger btn-sm">Restore original text</button>
          </form>
        </details>
      )}
    </div>
  );
}

const LABELS: Record<string, string> = {
  siteName: "Site name", siteNameMr: "Site name in Marathi", taglineMr: "Marathi tagline", tagline: "English tagline",
  metaDescription: "Search engine description", announcement: "Announcement", announcementHref: "Announcement link",
  footerAbout: "Footer about line", footerNote: "Footer small print", contactEmail: "Contact email",
  whatsapp: "WhatsApp link", instagram: "Instagram link", facebook: "Facebook link",
  ctaHref: "Button link", intervalSeconds: "Seconds per slide", name: "Cook’s name",
};
/** "faq.2.q" -> "Faq 3: q" when there's no label */
const labelsFor = (keys: string[]) => Object.fromEntries(keys.map((k) => [k, LABELS[k] ?? k.replace(/\.(\d+)\./, (_, n) => ` ${Number(n) + 1}: `)]));

function Shell({ section, children }: { section: SectionKey; children: ReactNode }) {
  return (
    <ActionForm action={saveContentAction} className="space-y-6" labels={labelsFor(Object.keys(LABELS))}>
      <input type="hidden" name="section" value={section} />
      {children}
      <div className="sticky bottom-4 z-10"><SubmitButton className="btn btn-primary shadow-xl">Save changes</SubmitButton></div>
    </ActionForm>
  );
}

async function GeneralForm() {
  const c = await getContent("general");
  return (
    <Shell section="general">
      <Section title="Name and taglines" hint="The logo artwork is separate: renaming the site also needs a new logo (see README).">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="siteName" label="Site name" defaultValue={c.siteName} required />
          <Field name="siteNameMr" label="Site name in Marathi" lang="mr" defaultValue={c.siteNameMr} />
          <Field name="taglineMr" label="Marathi tagline" lang="mr" defaultValue={c.taglineMr} hint="Shown in the footer" />
          <Field name="tagline" label="English tagline" defaultValue={c.tagline} hint="Used in the browser tab title" />
        </div>
        <TextArea name="metaDescription" label="Search engine description" rows={2} defaultValue={c.metaDescription} hint="What Google shows under the site name. About 150 characters." />
      </Section>
      <Section title="Announcement bar" hint="A strip across the top of every page, for news like “Diwali faral orders open”.">
        <Checkbox name="announcementOn" label="Show the announcement bar" defaultChecked={c.announcementOn} />
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field name="announcement" label="Announcement" defaultValue={c.announcement} />
          <Field name="announcementHref" label="Link (optional)" defaultValue={c.announcementHref} placeholder="/festivals" />
        </div>
      </Section>
      <Section title="Footer and contact" hint="Leave any link empty to hide it.">
        <TextArea name="footerAbout" label="About line" rows={2} defaultValue={c.footerAbout} />
        <Field name="footerNote" label="Small print" defaultValue={c.footerNote} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="contactEmail" label="Public contact email" type="email" defaultValue={c.contactEmail} />
          <Field name="whatsapp" label="WhatsApp link" defaultValue={c.whatsapp} placeholder="https://wa.me/..." />
          <Field name="instagram" label="Instagram link" defaultValue={c.instagram} placeholder="https://instagram.com/..." />
          <Field name="facebook" label="Facebook link" defaultValue={c.facebook} placeholder="https://facebook.com/..." />
        </div>
      </Section>
    </Shell>
  );
}

async function HomeForm() {
  const c = await getContent("home");
  const SHOW: [keyof typeof c.show, string][] = [
    ["festivals", "Upcoming festivals"], ["cook", "Cooked by (cook teaser)"], ["expect", "A mela, not just a meal"], ["dress", "Come dressed for the mela"],
    ["kitchen", "From her kitchen (photos)"], ["menu", "Dish highlights"], ["how", "How booking works"], ["faq", "Questions"], ["cta", "Closing call to action"],
  ];
  return (
    <Shell section="home">
      <Section title="Sections on the home page" hint="Untick to hide a section. The slider at the top is managed in Home slides.">
        <div className="grid gap-2 sm:grid-cols-3">{SHOW.map(([k, l]) => <Checkbox key={k} name={`show.${k}`} label={l} defaultChecked={c.show[k]} />)}</div>
      </Section>
      <Section title="Section headings" hint={ACCENT_HINT}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="festivalsEyebrow" label="Festivals: Marathi line" lang="mr" defaultValue={c.festivalsEyebrow} />
          <Field name="festivalsTitle" label="Festivals: heading" defaultValue={c.festivalsTitle} />
          <Field name="cookEyebrow" label="Cook teaser: Marathi line" lang="mr" defaultValue={c.cookEyebrow} />
          <Field name="cookTitle" label="Cook teaser: heading" defaultValue={c.cookTitle} />
        </div>
        <TextArea name="cookText" label="Cook teaser: text" rows={2} defaultValue={c.cookText} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="kitchenEyebrow" label="Kitchen photos: Marathi line" lang="mr" defaultValue={c.kitchenEyebrow} />
          <Field name="kitchenTitle" label="Kitchen photos: heading" defaultValue={c.kitchenTitle} />
          <Field name="menuEyebrow" label="Dish highlights: Marathi line" lang="mr" defaultValue={c.menuEyebrow} />
          <Field name="menuTitle" label="Dish highlights: heading" defaultValue={c.menuTitle} />
        </div>
        <TextArea name="menuIntro" label="Dish highlights: intro" rows={2} defaultValue={c.menuIntro} />
      </Section>
      <Section title="A mela, not just a meal" hint="Up to 8 cards. Clear every box in a card to remove it.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="expectEyebrow" label="Marathi line" lang="mr" defaultValue={c.expectEyebrow} />
          <Field name="expectTitle" label="Heading" defaultValue={c.expectTitle} />
        </div>
        {pad(c.expect, { icon: "", title: "", mr: "", text: "" }, 2, 8).map((x, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-[4rem_1fr_1fr] rounded-xl bg-cream p-3">
            <Field name={`expect.${i}.icon`} label="Icon" defaultValue={x.icon} />
            <Field name={`expect.${i}.title`} label={`Card ${i + 1} title`} defaultValue={x.title} />
            <Field name={`expect.${i}.mr`} label="Marathi" lang="mr" defaultValue={x.mr} />
            <TextArea name={`expect.${i}.text`} label="Text" rows={2} defaultValue={x.text} className="sm:col-span-3" />
          </div>
        ))}
      </Section>
      <Section title="How booking works" hint="Up to 6 steps.">
        <Field name="howTitle" label="Heading" defaultValue={c.howTitle} />
        {pad(c.how, { title: "", text: "" }, 1, 6).map((x, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-[1fr_2fr] rounded-xl bg-cream p-3">
            <Field name={`how.${i}.title`} label={`Step ${i + 1}`} defaultValue={x.title} />
            <TextArea name={`how.${i}.text`} label="Text" rows={2} defaultValue={x.text} />
          </div>
        ))}
      </Section>
      <Section title="Questions (FAQ)" hint="Up to 20. Clear a question and its answer to remove it.">
        <Field name="faqTitle" label="Heading" defaultValue={c.faqTitle} />
        {pad(c.faq, { q: "", a: "" }, 2, 20).map((x, i) => (
          <div key={i} className="space-y-2 rounded-xl bg-cream p-3">
            <Field name={`faq.${i}.q`} label={`Question ${i + 1}`} defaultValue={x.q} />
            <TextArea name={`faq.${i}.a`} label="Answer" rows={2} defaultValue={x.a} />
          </div>
        ))}
      </Section>
      <Section title="Closing call to action">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="ctaTitle" label="Heading" defaultValue={c.ctaTitle} />
          <Field name="ctaText" label="Text" defaultValue={c.ctaText} />
          <Field name="ctaLabel" label="Button label" defaultValue={c.ctaLabel} />
          <Field name="ctaHref" label="Button link" defaultValue={c.ctaHref} placeholder="/register" />
        </div>
      </Section>
    </Shell>
  );
}

async function CarouselForm() {
  const c = await getContent("carousel");
  return (
    <Shell section="carousel">
      <Section title="Home slider" hint="Visitors who prefer reduced motion never see autoplay. Hovering or focusing the slider always pauses it.">
        <Checkbox name="autoplay" label="Move to the next slide automatically" defaultChecked={c.autoplay} />
        <Field name="intervalSeconds" label="Seconds per slide" type="number" min={4} max={15} defaultValue={c.intervalSeconds} hint="Between 4 and 15" />
        <Checkbox name="showThumbnails" label="Show the round dish thumbnails" defaultChecked={c.showThumbnails} />
        <Checkbox name="showCounter" label="Show the slide counter (01 / 07)" defaultChecked={c.showCounter} />
        <p className="text-sm"><Link href="/admin/slides" className="underline font-semibold">Edit the slides themselves →</Link></p>
      </Section>
    </Shell>
  );
}

async function OurCookForm() {
  const c = await getContent("ourCook");
  return (
    <Shell section="ourCook">
      <Section title="Page" hint={`The page lives at /our-cook. Photos come from Site photos. ${ACCENT_HINT}.`}>
        <Checkbox name="enabled" label="Show the Our cook page and its links" defaultChecked={c.enabled} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="name" label="Cook’s name" defaultValue={c.name} required />
          <Field name="eyebrowMr" label="Marathi line" lang="mr" defaultValue={c.eyebrowMr} />
          <Field name="role" label="Role line" defaultValue={c.role} />
        </div>
        <TextArea name="intro" label="Introduction" rows={3} defaultValue={c.intro} />
      </Section>
      <Section title="Numbers" hint="Up to 4.">
        {pad(c.stats, { big: "", small: "" }, 1, 4).map((x, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-[1fr_2fr]">
            <Field name={`stats.${i}.big`} label={`Number ${i + 1}`} defaultValue={x.big} placeholder="20 years" />
            <Field name={`stats.${i}.small`} label="Label" defaultValue={x.small} />
          </div>
        ))}
      </Section>
      <Section title="Story">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="storyEyebrowMr" label="Marathi line" lang="mr" defaultValue={c.storyEyebrowMr} />
          <Field name="storyTitle" label="Heading" defaultValue={c.storyTitle} />
        </div>
        <TextArea name="story" label="Story" rows={10} defaultValue={c.story} hint="Leave a blank line between paragraphs" />
        <Field name="bigMenuTitle" label="Signature menu heading" defaultValue={c.bigMenuTitle} />
        <TextArea name="bigMenu" label="Signature menu (one dish per line)" rows={5} defaultValue={c.bigMenu} />
      </Section>
      <Section title="Brand">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="brandName" label="Brand name" defaultValue={c.brandName} />
          <Field name="brandNameMr" label="Brand name in Marathi/Hindi" lang="mr" defaultValue={c.brandNameMr} />
        </div>
        <Field name="brandTagline" label="Brand tagline" defaultValue={c.brandTagline} />
        <TextArea name="brandText" label="Brand text" rows={2} defaultValue={c.brandText} />
      </Section>
      <Section title="Cuisines" hint="Up to 8.">
        <Field name="cuisinesTitle" label="Heading" defaultValue={c.cuisinesTitle} />
        {pad(c.cuisines, { en: "", mr: "", text: "" }, 1, 8).map((x, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-2 rounded-xl bg-cream p-3">
            <Field name={`cuisines.${i}.en`} label={`Cuisine ${i + 1}`} defaultValue={x.en} />
            <Field name={`cuisines.${i}.mr`} label="In Marathi" lang="mr" defaultValue={x.mr} />
            <TextArea name={`cuisines.${i}.text`} label="What she cooks" rows={3} defaultValue={x.text} className="sm:col-span-2" />
          </div>
        ))}
        <TextArea name="strengths" label="In the kitchen (one strength per line)" rows={5} defaultValue={c.strengths} />
      </Section>
      <Section title="Training and languages" hint="Up to 4 boxes.">
        {pad(c.credentials, { label: "", value: "" }, 1, 4).map((x, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-[1fr_2fr]">
            <Field name={`credentials.${i}.label`} label={`Box ${i + 1} label`} defaultValue={x.label} />
            <Field name={`credentials.${i}.value`} label="Text" defaultValue={x.value} />
          </div>
        ))}
      </Section>
      <Section title="Food portfolio and closing">
        <Field name="portfolioTitle" label="Portfolio heading" defaultValue={c.portfolioTitle} />
        <TextArea name="portfolioIntro" label="Portfolio intro" rows={2} defaultValue={c.portfolioIntro} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="ctaTitle" label="Closing heading" defaultValue={c.ctaTitle} />
          <Field name="ctaText" label="Closing text" defaultValue={c.ctaText} />
        </div>
      </Section>
    </Shell>
  );
}

async function LegalForm() {
  const c = await getContent("legal");
  return (
    <Shell section="legal">
      <Section title="Booking terms" hint="Start a line with “## ” for a heading. Leave a blank line between paragraphs. Have it reviewed by a solicitor before taking real bookings.">
        <TextArea name="terms" label="Booking terms (/terms)" rows={20} defaultValue={c.terms} />
      </Section>
      <Section title="Privacy notice" hint="Add your business name, address and ICO registration number.">
        <TextArea name="privacy" label="Privacy notice (/privacy)" rows={20} defaultValue={c.privacy} />
      </Section>
    </Shell>
  );
}
