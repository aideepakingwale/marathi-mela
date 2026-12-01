import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatPence } from "@/lib/money";
import { formatDateTime, formatTime, utcToLondonLocal } from "@/lib/time";
import { seatsTaken, soldByTicket } from "@/lib/pricing";
import { FESTIVAL_SECTIONS, label } from "@/lib/constants";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Field, Select, SubmitButton } from "@/components/form";
import { DietMark } from "@/components/dish-tags";
import { FestivalForm } from "../festival-form";
import { MediaManager } from "@/components/media-manager";
import {
  addFestivalMenuItemAction, addSittingAction, addTicketTypeAction, deleteSittingAction, deleteTicketTypeAction,
  removeFestivalMenuItemAction, toggleTicketTypeAction, updateSittingCapacityAction, updateTicketCapacityAction,
} from "../../festival-actions";
import { sendRemindersAction } from "../../email-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manage festival" };

const SECTION_OPTIONS = FESTIVAL_SECTIONS.map((s) => ({ value: s.value, label: `${s.label} (${s.mr})` }));

export default async function EditFestivalPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { created } = await searchParams;
  const [festival, venues, dishes] = await Promise.all([
    db.festival.findUnique({
      where: { id },
      include: {
        venue: true,
        sittings: { orderBy: { startsAt: "asc" }, include: { bookings: { select: { seats: true, status: true, holdExpiresAt: true } } } },
        ticketTypes: { orderBy: [{ sortOrder: "asc" }, { pricePence: "desc" }], include: { bookingLines: { select: { ticketTypeId: true, quantity: true, booking: { select: { status: true, holdExpiresAt: true } } } } } },
        menuItems: { orderBy: [{ section: "asc" }, { sortOrder: "asc" }], include: { menuItem: true, _count: { select: { interests: true } } } },
        media: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
        _count: { select: { interests: true, bookings: true } },
      },
    }),
    db.venue.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, capacity: true } }),
    db.menuItem.findMany({ where: { active: true }, orderBy: [{ category: "asc" }, { name: "asc" }], select: { id: true, name: true, nameMr: true, defaultPricePence: true, diet: true } }),
  ]);
  if (!festival) notFound();
  const [toRemind, reminded] = await Promise.all([
    db.booking.count({ where: { festivalId: festival.id, status: "CONFIRMED", reminderSentAt: null, sitting: { startsAt: { gt: new Date() } } } }),
    db.booking.count({ where: { festivalId: festival.id, status: "CONFIRMED", reminderSentAt: { not: null } } }),
  ]);

  const sold = soldByTicket(festival.ticketTypes.flatMap((t) => t.bookingLines));
  const totalCap = festival.sittings.reduce((s, x) => s + x.capacity, 0);
  const totalSold = festival.sittings.reduce((s, x) => s + seatsTaken(x.bookings), 0);
  const onMenu = new Set(festival.menuItems.map((m) => m.menuItemId));
  const sections = FESTIVAL_SECTIONS.filter((s) => festival.menuItems.some((m) => m.section === s.value));

  return (
    <div className="space-y-10 max-w-5xl">
      <div>
        <Link href="/admin/festivals" className="text-sm underline text-muted">← Festivals</Link>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
          <h1 className="text-3xl">{festival.title} {festival.titleMr && <span lang="mr" className="text-xl text-saffron">{festival.titleMr}</span>}</h1>
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/festivals/${festival.id}/prep`} className="btn btn-secondary btn-sm">Kitchen prep sheet</Link>
            <Link href={`/admin/bookings?festival=${festival.id}`} className="btn btn-secondary btn-sm">Bookings ({festival._count.bookings})</Link>
            <Link href={`/admin/waitlist?festival=${festival.id}`} className="btn btn-secondary btn-sm">Waitlist ({festival._count.interests})</Link>
            {festival.status === "PUBLISHED" && <Link href={`/festivals/${festival.slug}`} className="btn btn-ghost btn-sm">View live page</Link>}
          </div>
        </div>
        {created && <p className="notice notice-ok mt-4">Festival created as a draft. Now add sittings, tickets and the menu, then publish.</p>}
        <div className="grid gap-4 sm:grid-cols-4 mt-4">
          <Stat label="Status" value={festival.status.toLowerCase()} />
          <Stat label="Seats sold" value={`${totalSold} / ${totalCap}`} />
          <Stat label="Dishes on menu" value={String(festival.menuItems.length)} />
          <Stat label="Venue" value={festival.venue.name} />
        </div>
      </div>

      {/* Reminder emails */}
      <section className="card p-5 space-y-3" aria-labelledby="remind-h">
        <h2 id="remind-h" className="text-2xl">Reminder emails</h2>
        <p className="text-muted text-sm">A “see you soon” email with the time, address, dress code and your guest instructions. Send it two or three days before the festival. Each guest gets it once; guests who book later can be sent theirs by pressing again.</p>
        <p className="text-sm"><strong>{toRemind}</strong> confirmed booking{toRemind === 1 ? "" : "s"} still to remind · {reminded} already reminded</p>
        {/* The form stays on the page after sending, so its result message stays visible. */}
        <ActionForm action={sendRemindersAction} className="space-y-3">
          <input type="hidden" name="festivalId" value={festival.id} />
          {toRemind > 0 && (
            <>
              <Checkbox name="confirm" label={`Yes, email ${toRemind} guest${toRemind === 1 ? "" : "s"} now`} />
              <SubmitButton className="btn btn-secondary" pendingText="Sending…">Send reminders</SubmitButton>
            </>
          )}
        </ActionForm>
      </section>

      {/* Sittings */}
      <section>
        <h2 className="text-2xl mb-1">Sittings</h2>
        <p className="text-muted text-sm mb-3">Time slots with their own seat limits. The venue holds {festival.venue.capacity}.</p>
        <div className="overflow-x-auto card">
          <table className="table">
            <thead><tr><th>Sitting</th><th>Time</th><th>Booked</th><th>Seats</th><th></th></tr></thead>
            <tbody>
              {festival.sittings.map((s) => {
                const taken = seatsTaken(s.bookings);
                return (
                  <tr key={s.id}>
                    <td className="font-semibold">{s.label}</td>
                    <td>{formatDateTime(s.startsAt)} – {formatTime(s.endsAt)}</td>
                    <td>{taken}</td>
                    <td>
                      <form action={updateSittingCapacityAction} className="flex gap-2 items-center">
                        <input type="hidden" name="id" value={s.id} />
                        <input name="capacity" type="number" min={taken} max={2000} defaultValue={s.capacity} className="input w-24" aria-label={`Seats for ${s.label}`} />
                        <button className="btn btn-ghost btn-sm">Update</button>
                      </form>
                    </td>
                    <td>{s.bookings.length === 0 && (
                      <form action={deleteSittingAction}><input type="hidden" name="id" value={s.id} /><button className="text-sm underline text-[#a3122a]">Delete</button></form>
                    )}</td>
                  </tr>
                );
              })}
              {!festival.sittings.length && <tr><td colSpan={5} className="text-muted">No sittings yet.</td></tr>}
            </tbody>
          </table>
        </div>
        <ActionForm action={addSittingAction} resetOnSuccess labels={{ label: "Name", startsAt: "Start", endsAt: "End", capacity: "Seats" }} className="mt-4 card p-4 grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr_0.6fr_auto] items-end">
          <input type="hidden" name="festivalId" value={festival.id} />
          <Field name="label" label="Sitting name" placeholder="Lunch sitting 1" />
          <Field name="startsAt" label="Starts" type="datetime-local" defaultValue={utcToLondonLocal(festival.startsAt)} />
          <Field name="endsAt" label="Ends" type="datetime-local" defaultValue={utcToLondonLocal(festival.endsAt)} />
          <Field name="capacity" label="Seats" type="number" min={1} max={festival.venue.capacity} defaultValue={Math.min(45, festival.venue.capacity)} />
          <SubmitButton>Add sitting</SubmitButton>
        </ActionForm>
      </section>

      {/* Tickets and offerings */}
      <section>
        <h2 className="text-2xl mb-1">Tickets and offerings</h2>
        <p className="text-muted text-sm mb-3">
          Each ticket is tied to an offering, for example the veg thali, the upvas thali or the non-veg add-on.
          Set a limit to cap how many of an offering you can cook. Portion factor weights the kitchen plan (a child = 0.5).
        </p>
        <div className="overflow-x-auto card">
          <table className="table">
            <thead><tr><th>Ticket</th><th>Offering</th><th>Price</th><th>Sold</th><th>Limit</th><th>Portion</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {festival.ticketTypes.map((t) => {
                const n = sold.get(t.id) ?? 0;
                return (
                  <tr key={t.id} className={t.active ? "" : "opacity-60"}>
                    <td><span className="font-semibold">{t.name}</span><br /><span className="text-xs text-muted">{t.kind === "ADDON" ? "Add-on" : "Seat"} · up to {t.maxPerBooking} per booking</span></td>
                    <td>{t.offering ? label(FESTIVAL_SECTIONS, t.offering) : "Main thali"}</td>
                    <td>{formatPence(t.pricePence)}</td>
                    <td>{n}{t.capacity ? ` (${Math.max(0, t.capacity - n)} left)` : ""}</td>
                    <td>
                      <form action={updateTicketCapacityAction} className="flex gap-2 items-center">
                        <input type="hidden" name="id" value={t.id} />
                        <input name="capacity" type="number" min={0} max={5000} defaultValue={t.capacity ?? ""} placeholder="No limit" className="input w-24" aria-label={`Limit for ${t.name}`} />
                        <button className="btn btn-ghost btn-sm">Set</button>
                      </form>
                    </td>
                    <td>×{t.portionFactor}</td>
                    <td>
                      <form action={toggleTicketTypeAction}><input type="hidden" name="id" value={t.id} /><button className="text-sm underline">{t.active ? "On sale · pause" : "Paused · resume"}</button></form>
                    </td>
                    <td>{t.bookingLines.length === 0 && (
                      <form action={deleteTicketTypeAction}><input type="hidden" name="id" value={t.id} /><button className="text-sm underline text-[#a3122a]">Delete</button></form>
                    )}</td>
                  </tr>
                );
              })}
              {!festival.ticketTypes.length && <tr><td colSpan={8} className="text-muted">No tickets yet.</td></tr>}
            </tbody>
          </table>
        </div>
        <ActionForm action={addTicketTypeAction} resetOnSuccess labels={{ name: "Name", price: "Price", maxPerBooking: "Per booking", capacity: "Limit", portionFactor: "Portion factor" }} className="mt-4 card p-4 space-y-3">
          <input type="hidden" name="festivalId" value={festival.id} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field name="name" label="Ticket name" placeholder="Adult thali" />
            <Select name="kind" label="Type" options={[{ value: "ADMISSION", label: "Seat (takes a seat)" }, { value: "ADDON", label: "Add-on (no seat)" }]} />
            <Select name="offering" label="Offering" options={[{ value: "", label: "Main thali" }, ...SECTION_OPTIONS]} />
            <Field name="price" label="Price (£)" type="number" step="0.01" min="0" placeholder="30.00" />
            <Field name="capacity" label="Limit (optional)" type="number" min={1} placeholder="No limit" hint="E.g. 15 upvas thalis" />
            <Field name="maxPerBooking" label="Most per booking" type="number" min={1} max={50} defaultValue={10} />
            <Field name="portionFactor" label="Portion factor" type="number" step="0.1" min={0} max={3} defaultValue={1} hint="Child = 0.5" />
            <Field name="sortOrder" label="Order" type="number" min={0} defaultValue={festival.ticketTypes.length} />
            <Field name="description" label="Short description" placeholder="Ages 4–11" />
          </div>
          <SubmitButton>Add ticket</SubmitButton>
        </ActionForm>
      </section>

      {/* Menu */}
      <section>
        <h2 className="text-2xl mb-1">Menu for this festival</h2>
        <p className="text-muted text-sm mb-3">Pick dishes from the master menu. Included dishes come with the ticket; others are sold separately. Portions per guest drive the prep sheet.</p>
        {sections.map((s) => (
          <div key={s.value} className="mb-4">
            <h3 className="text-lg font-display text-maroon">{s.label} <span lang="mr" className="text-saffron">{s.mr}</span></h3>
            <div className="overflow-x-auto card mt-2">
              <table className="table">
                <thead><tr><th>Dish</th><th>Price</th><th>Portions / guest</th><th>Interest</th><th></th></tr></thead>
                <tbody>
                  {festival.menuItems.filter((m) => m.section === s.value).map((m) => (
                    <tr key={m.id}>
                      <td><DietMark diet={m.menuItem.diet} /> <Link className="underline" href={`/admin/menu/${m.menuItemId}`}>{m.menuItem.name}</Link> {m.menuItem.nameMr && <span lang="mr" className="text-muted">{m.menuItem.nameMr}</span>}</td>
                      <td>{m.included ? "Included" : formatPence(m.pricePence ?? m.menuItem.defaultPricePence)}</td>
                      <td>{m.portionsPerGuest}</td>
                      <td>{m._count.interests ? `♥ ${m._count.interests}` : "–"}</td>
                      <td><form action={removeFestivalMenuItemAction}><input type="hidden" name="id" value={m.id} /><button className="text-sm underline text-[#a3122a]">Remove</button></form></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        {!festival.menuItems.length && <p className="notice">No dishes yet.</p>}
        <ActionForm action={addFestivalMenuItemAction} resetOnSuccess labels={{ menuItemId: "Dish", price: "Price", portionsPerGuest: "Portions" }} className="mt-4 card p-4 space-y-3">
          <input type="hidden" name="festivalId" value={festival.id} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Select name="menuItemId" label="Dish" options={[{ value: "", label: "Choose a dish…" }, ...dishes.map((d) => ({ value: d.id, label: `${onMenu.has(d.id) ? "✓ " : ""}${d.name}${d.nameMr ? ` · ${d.nameMr}` : ""} (${formatPence(d.defaultPricePence)})` }))]} hint="✓ = already on the menu; saving updates it" />
            <Select name="section" label="Section" options={SECTION_OPTIONS} defaultValue="LUNCH" />
            <Field name="price" label="Price if sold separately (£)" type="number" step="0.01" min="0" hint="Leave empty for included dishes" />
            <Field name="portionsPerGuest" label="Portions per guest" type="number" step="0.1" min="0.1" max="10" defaultValue={1} hint="Chapati 2, sweets 0.6. For dishes sold separately: share of guests who buy one, e.g. 0.3" />
            <Field name="sortOrder" label="Order" type="number" min={0} defaultValue={festival.menuItems.length} />
            <div className="self-end pb-2"><Checkbox name="included" label="Included in the ticket" defaultChecked /></div>
          </div>
          <SubmitButton>Add to menu</SubmitButton>
        </ActionForm>
      </section>

      <MediaManager title="Festival photos and videos" media={festival.media} festivalId={festival.id} />

      <section>
        <h2 className="text-2xl mb-3">Festival details, terms and instructions</h2>
        <FestivalForm festival={festival} venues={venues} />
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="card p-4"><p className="text-sm text-muted">{label}</p><p className="text-xl font-bold capitalize">{value}</p></div>;
}
