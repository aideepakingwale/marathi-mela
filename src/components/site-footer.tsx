import Link from "next/link";
import { KathBorder } from "./nauvari";
import { Wordmark } from "./wordmark";
import { getContent } from "@/lib/site-content";

export async function SiteFooter() {
  const [g, cook] = await Promise.all([getContent("general"), getContent("ourCook")]);
  const social = [["WhatsApp", g.whatsapp], ["Instagram", g.instagram], ["Facebook", g.facebook]].filter(([, href]) => href);
  return (
    <footer className="mt-16 nv-chaukad text-cream">
      <KathBorder />
      <div className="mx-auto max-w-6xl px-4 py-10 grid gap-8 sm:grid-cols-3">
        <div>
          <Wordmark tone="zari" className="h-9 w-auto" />
          {g.taglineMr && <p lang="mr" className="mt-1 text-sand">{g.taglineMr}</p>}
          {g.footerAbout && <p className="mt-3 text-sm text-sand/90">{g.footerAbout}</p>}
          {(g.contactEmail || social.length > 0) && (
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {g.contactEmail && <li><a href={`mailto:${g.contactEmail}`} className="underline">{g.contactEmail}</a></li>}
              {social.map(([label, href]) => <li key={label}><a href={href} className="underline" target="_blank" rel="noopener noreferrer">{label}</a></li>)}
            </ul>
          )}
        </div>
        <div>
          <p className="font-semibold text-turmeric">Visit</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li><Link href="/festivals" className="hover:underline">Upcoming festivals</Link></li>
            {cook.enabled && <li><Link href="/our-cook" className="hover:underline">Our cook</Link></li>}
            <li><Link href="/#faq" className="hover:underline">Questions</Link></li>
            <li><Link href="/account" className="hover:underline">My bookings</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-turmeric">Good to know</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li><Link href="/allergens" className="hover:underline">Allergen information</Link></li>
            <li><Link href="/terms" className="hover:underline">Booking terms</Link></li>
            <li><Link href="/privacy" className="hover:underline">Privacy notice</Link></li>
          </ul>
        </div>
      </div>
      <p className="text-center text-xs text-sand/80 pb-6">© {new Date().getFullYear()} {g.siteName}. {g.footerNote}</p>
    </footer>
  );
}
