import Link from "next/link";
import { formatDate, formatTime } from "@/lib/time";
import { formatPence } from "@/lib/money";
import { KathBorder } from "./nauvari";

type Props = {
  festival: {
    slug: string; title: string; titleMr: string | null; tagline: string | null; theme: string | null;
    startsAt: Date; endsAt: Date; venue: { name: string; city: string }; seatsLeft: number; fromPence: number | null;
    cover?: { url: string; alt: string | null } | null;
  };
};

export function FestivalCard({ festival: f }: Props) {
  const low = f.seatsLeft > 0 && f.seatsLeft <= 15;
  return (
    <article className="card card-lift overflow-hidden flex flex-col">
      {f.cover ? (
        <Link href={`/festivals/${f.slug}`} tabIndex={-1} aria-hidden="true" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={f.cover.url} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />
        </Link>
      ) : null}
      <KathBorder height={f.cover ? 24 : 32} scheme={f.cover ? "hirva" : "rani"} />
      <div className="p-5 flex-1 flex flex-col">
        {f.theme && <p className="badge bg-rani-light text-rani w-fit">{f.theme}</p>}
        <h3 className="mt-2 text-2xl">
          <Link href={`/festivals/${f.slug}`} className="hover:underline">{f.title}</Link>
        </h3>
        {f.titleMr && <p lang="mr" className="text-maroon/80 font-display">{f.titleMr}</p>}
        {f.tagline && <p className="mt-2 text-muted text-sm">{f.tagline}</p>}
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="font-semibold">When</dt>
          <dd>{formatDate(f.startsAt)}, {formatTime(f.startsAt)}–{formatTime(f.endsAt)}</dd>
          <dt className="font-semibold">Where</dt>
          <dd>{f.venue.name}, {f.venue.city}</dd>
        </dl>
        <div className="mt-auto pt-5 flex items-center justify-between gap-3">
          <div>
            {f.fromPence !== null && <p className="text-lg font-bold text-ink">from {formatPence(f.fromPence)}</p>}
            <p className={`text-sm ${f.seatsLeft === 0 ? "text-[#a3122a]" : low ? "text-saffron font-semibold" : "text-leaf"}`}>
              {f.seatsLeft === 0 ? "Sold out" : low ? `Only ${f.seatsLeft} seats left` : `${f.seatsLeft} seats available`}
            </p>
          </div>
          <Link href={`/festivals/${f.slug}`} className="btn btn-primary">{f.seatsLeft === 0 ? "View" : "Book seats"}</Link>
        </div>
      </div>
    </article>
  );
}
