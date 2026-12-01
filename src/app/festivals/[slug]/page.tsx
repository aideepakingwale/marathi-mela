import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { festivalBySlug, sitePhotos } from "@/lib/queries";
import { currentUser } from "@/lib/auth";
import { bookingWindowState } from "@/lib/pricing";
import { formatDate, formatDateTime, formatTime } from "@/lib/time";
import { formatPence } from "@/lib/money";
import { FESTIVAL_SECTIONS, label } from "@/lib/constants";
import { getPaymentConfig } from "@/lib/payments";
import { memberSummary } from "@/lib/loyalty";
import { AllergenList, DietMark, DishFlags } from "@/components/dish-tags";
import { Toran } from "@/components/motifs";
import { NauvariFigure, PeacockMotif, PhetaFigure } from "@/components/attire";
import { KathBorder } from "@/components/nauvari";
import { DishGallery } from "@/components/dish-gallery";
import { BookingForm } from "./booking-form";
import { WaitlistForm } from "./waitlist-form";
import { toggleDishInterestAction } from "./interest-actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const f = await festivalBySlug((await params).slug);
  return f ? { title: f.title, description: f.tagline ?? f.description.slice(0, 150) } : { title: "Festival not found" };
}

export default async function FestivalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await currentUser();
  const f = await festivalBySlug(slug, false, user?.id);
  if (!f) notFound();
  const [cfg, member] = await Promise.all([getPaymentConfig(), user ? memberSummary(user.id) : null]);
  const window = bookingWindowState(f);
  const sections = FESTIVAL_SECTIONS.map((s) => ({ ...s, items: f.menuItems.filter((m) => m.section === s.value) })).filter((s) => s.items.length);
  const allSittingsFull = f.sittings.every((s) => s.seatsLeft === 0);
  // One waitlist choice per offering (adult and child tickets can share the same offering).
  const offerings = [...new Set(f.ticketTypes.map((t) => t.offering).filter((o): o is string => !!o))]
    .map((o) => ({ value: o, label: label(FESTIVAL_SECTIONS, o) }));
  const site = await sitePhotos();
  // The festival's own photo, else the lead photo from the cook's portfolio.
  const cover = f.gallery.find((m) => m.kind === "IMAGE") ?? site.PORTFOLIO.find((m) => m.kind === "IMAGE") ?? null;

  return (
    <article>
      <header className="nv-butti">
        <Toran className="w-full h-10 sm:h-14" />
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-4 grid gap-8 lg:grid-cols-[1.6fr_1fr] items-end">
          <div>
          <Link href="/festivals" className="text-sm text-muted underline">← All festivals</Link>
          {f.theme && <p className="mt-3 badge bg-white text-saffron border border-saffron/30">{f.theme}</p>}
          <h1 className="mt-2 text-4xl sm:text-5xl">{f.title}</h1>
          {f.titleMr && <p lang="mr" className="mt-1 font-display text-2xl text-saffron">{f.titleMr}</p>}
          {f.tagline && <p lang="mr" className="mt-3 text-lg text-muted">{f.tagline}</p>}
          <dl className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="card card-kath p-4 pt-5"><dt className="text-sm text-muted">Date</dt><dd className="font-semibold">{formatDate(f.startsAt)}</dd><dd className="text-sm">{formatTime(f.startsAt)}–{formatTime(f.endsAt)}</dd></div>
            <div className="card card-kath p-4 pt-5"><dt className="text-sm text-muted">Venue</dt><dd className="font-semibold">{f.venue.name}</dd><dd className="text-sm">{f.venue.addressLine1}, {f.venue.city} {f.venue.postcode}</dd>
              {f.venue.mapUrl && <dd><a href={f.venue.mapUrl} className="text-sm underline text-saffron" target="_blank" rel="noopener noreferrer">Map</a></dd>}</div>
            <div className="card card-kath p-4 pt-5"><dt className="text-sm text-muted">Format</dt><dd className="font-semibold">{f.isUnlimited ? "Unlimited thali, served at your table" : "Set menu"}</dd>{f.dressCode && <dd className="text-sm">{f.dressCode}</dd>}</div>
          </dl>
          </div>
          {cover ? (
            <figure className="hidden lg:block rounded-2xl overflow-hidden shadow-xl border-4 border-zari">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={cover.url} alt={cover.alt ?? f.title} className="aspect-[4/5] w-full object-cover" />
              {cover.credit && <figcaption className="bg-white px-3 py-1 text-[11px] text-muted">{cover.credit}</figcaption>}
              <KathBorder height={28} teeth="up" />
            </figure>
          ) : (
            <div className="hidden lg:flex items-end justify-center gap-2" aria-hidden>
              <NauvariFigure className="h-72 w-auto drop-shadow" />
              <PhetaFigure className="h-72 w-auto drop-shadow" />
            </div>
          )}
        </div>
        <KathBorder teeth="up" />
      </header>

      <div className="mx-auto max-w-6xl px-4 py-10 grid gap-10 lg:grid-cols-[1.5fr_1fr] items-start">
        <div>
          <section>
            <h2 className="text-3xl">About this mela</h2>
            <p className="mt-3 whitespace-pre-line text-lg leading-relaxed">{f.description}</p>
          </section>

          {f.gallery.length > 0 && (
            <section className="mt-10" aria-labelledby="gal-h">
              <h2 id="gal-h" className="text-3xl flex items-center gap-2"><PeacockMotif size={40} /> From our kitchen <span lang="mr" className="text-lg text-rani font-display">आमच्या स्वयंपाकघरातून</span></h2>
              <DishGallery items={f.gallery} title={f.title} layout="grid" className="mt-4" />
            </section>
          )}

          {f.ticketTypes.some((t) => t.capacity !== null) && (
            <section className="mt-8" aria-labelledby="offer-h">
              <h2 id="offer-h" className="text-2xl">Limited offerings</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {f.ticketTypes.filter((t) => t.capacity !== null).map((t) => (
                  <li key={t.id} className="card card-kath card-kath-rani p-4 pt-5">
                    <p className="font-semibold">{t.name}</p>
                    {t.offering && <p className="text-sm text-muted">{label(FESTIVAL_SECTIONS, t.offering)}</p>}
                    <p className={`mt-1 font-semibold ${t.left === 0 ? "text-[#a3122a]" : (t.left ?? 0) <= 5 ? "text-saffron" : "text-leaf"}`}>
                      {t.left === 0 ? "Sold out" : `${t.left} of ${t.capacity} left`}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-10" aria-labelledby="menu-h">
            <h2 id="menu-h" className="text-3xl">Menu</h2>
            <p className="mt-1 text-muted">Allergens come from each recipe. Tap ♡ on the dishes you’re looking forward to: it helps our kitchen plan.</p>
            {sections.map((s) => (
              <div key={s.value} className="mt-6">
                <h3 className="text-2xl flex items-baseline gap-3">{s.label} <span lang="mr" className="text-base text-saffron">{s.mr}</span></h3>
                {s.value === "NONVEG" && <p className="text-sm text-muted">With the non-veg add-on. Cooked and served separately; all meat is halal.</p>}
                {s.value === "FASTING" && <p className="text-sm text-muted">With the upvas thali ticket. No grains, onion or garlic.</p>}
                <ul className="mt-3 divide-y divide-sand card">
                  {s.items.map((m) => (
                    <li key={m.id} className="p-4 flex gap-3">
                      {m.gallery.length > 0 ? (
                        <div className="relative shrink-0">
                          <DishGallery items={m.gallery} title={m.menuItem.name} className="block h-20 w-24 sm:h-24 sm:w-32" />
                          <span className="absolute -left-1 -top-1"><DietMark diet={m.menuItem.diet} /></span>
                        </div>
                      ) : <DietMark diet={m.menuItem.diet} />}
                      <div className="flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-semibold">{m.menuItem.name} {m.menuItem.nameMr && <span lang="mr" className="font-normal text-maroon/80">· {m.menuItem.nameMr}</span>}</p>
                          <p className="text-sm font-semibold">{m.included ? <span className="text-leaf">Included</span> : m.pricePence ? formatPence(m.pricePence) : null}</p>
                        </div>
                        {m.menuItem.description && <p className="text-sm text-muted">{m.menuItem.description}</p>}
                        <div className="mt-1 flex flex-wrap gap-2 items-center"><DishFlags item={m.menuItem} /><AllergenList codes={m.allergens} /></div>
                      </div>
                      <div className="shrink-0 text-center">
                        {user ? (
                          <form action={toggleDishInterestAction}>
                            <input type="hidden" name="festivalMenuItemId" value={m.id} />
                            <button type="submit" className={`h-10 w-10 rounded-full border-2 text-lg ${m.iAmInterested ? "bg-saffron border-saffron text-white" : "border-sand text-saffron hover:bg-saffron-light"}`}
                              aria-pressed={m.iAmInterested} aria-label={`${m.iAmInterested ? "Remove" : "Add"} ${m.menuItem.name} ${m.iAmInterested ? "from" : "to"} dishes I'm looking forward to`}>
                              {m.iAmInterested ? "♥" : "♡"}
                            </button>
                          </form>
                        ) : <span className="text-lg text-saffron" aria-hidden>♡</span>}
                        <p className="text-xs text-muted" aria-label={`${m.interestCount} guests looking forward to this`}>{m.interestCount}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          {f.instructions && (
            <section className="mt-10" aria-labelledby="ins-h">
              <h2 id="ins-h" className="text-2xl">Guest instructions</h2>
              <ul className="mt-3 space-y-2">
                {f.instructions.split("\n").filter(Boolean).map((line, i) => <li key={i} className="flex gap-2"><span className="text-saffron" aria-hidden>✦</span><span>{line}</span></li>)}
              </ul>
            </section>
          )}

          {(f.terms || f.cancellationPolicy) && (
            <section className="mt-10" aria-labelledby="terms-h">
              <h2 id="terms-h" className="text-2xl">Terms and conditions for this event</h2>
              {f.cancellationPolicy && <p className="mt-2"><strong>Cancellation:</strong> {f.cancellationPolicy}</p>}
              {f.terms && <div className="mt-3 whitespace-pre-line text-muted card p-4 text-sm leading-relaxed">{f.terms}</div>}
              <p className="mt-2 text-sm text-muted">These apply alongside our general <Link href="/terms" className="underline">booking terms</Link>.</p>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 space-y-4" aria-labelledby="book-h">
          <div className="card card-kath p-6">
            <h2 id="book-h" className="text-2xl">Book your seats</h2>
            {window === "OPEN" && !allSittingsFull ? (
              user ? (
                <BookingForm
                  festivalId={f.id}
                  maxSeats={f.maxTicketsPerBooking}
                  phone={user.phone ?? ""}
                  feePence={cfg.bookingFeePence}
                  holdMinutes={cfg.provider === "STRIPE" ? Math.max(cfg.holdMinutes, 32) : cfg.holdMinutes}
                  sittings={f.sittings.map((s) => ({ id: s.id, label: s.label, time: `${formatTime(s.startsAt)}–${formatTime(s.endsAt)}`, seatsLeft: s.seatsLeft }))}
                  tickets={f.ticketTypes.map((t) => ({ id: t.id, name: t.name, description: t.description, kind: t.kind, pricePence: t.pricePence, max: t.maxPerBooking, left: t.left }))}
                  dishes={f.menuItems.map((m) => ({ id: m.id, name: m.menuItem.name, checked: m.iAmInterested }))}
                  loyalty={member && member.scheme.enabled ? { name: member.scheme.name, balance: member.balance, min: member.scheme.minRedeemPoints, valuePence: member.scheme.pointValuePence, maxPercent: member.scheme.maxRedeemPercent } : null}
                />
              ) : (
                <div className="mt-4 space-y-3">
                  <p className="text-muted">Log in or create an account to book. It keeps your tickets, receipts and loyalty points in one place.</p>
                  <Link href={`/login?next=/festivals/${f.slug}`} className="btn btn-primary w-full">Log in to book</Link>
                  <Link href={`/register?next=/festivals/${f.slug}`} className="btn btn-secondary w-full">Create an account</Link>
                </div>
              )
            ) : (
              <p className="mt-4 notice">
                {allSittingsFull && window === "OPEN" ? "All sittings are full." : window === "NOT_YET" && f.bookingOpensAt ? `Booking opens ${formatDateTime(f.bookingOpensAt)}.` : window === "CLOSED" ? "Booking has closed for this festival." : "This festival isn't open for booking."}
              </p>
            )}
          </div>

          {window !== "CLOSED" && window !== "UNAVAILABLE" && (
            <div className="card card-kath p-6">
              <h2 className="text-xl">{allSittingsFull || window === "NOT_YET" ? "Join the waitlist" : "Can't find what you want?"}</h2>
              <p className="text-sm text-muted mt-1">Register your interest for a full sitting or a sold-out offering. We’ll contact you if places come up.</p>
              {user ? (
                <WaitlistForm festivalId={f.id} sittings={f.sittings.map((s) => ({ value: s.id, label: `${s.label} ${formatTime(s.startsAt)}` }))} offerings={offerings} already={f.myWaitlist} />
              ) : (
                <Link href={`/login?next=/festivals/${f.slug}`} className="btn btn-secondary btn-sm mt-3">Log in to join</Link>
              )}
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}
