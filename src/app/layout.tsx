import type { Metadata, Viewport } from "next";
import { Gotu, Great_Vibes, Mukta, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Link from "next/link";
import { getContent } from "@/lib/site-content";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

const mukta = Mukta({ variable: "--font-mukta", subsets: ["latin", "devanagari"], weight: ["400", "500", "600", "700"], display: "swap" });
// English headings: Playfair Display, a high-contrast serif with a graceful italic for accents.
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], style: ["normal", "italic"], display: "swap" });
// Marathi everywhere: Gotu, an elegant Devanagari face chosen by the owner after a side-by-side test of
// jodakshare (द्य त्स स्कृ त्र ज्ञ क्ष द्ध श्री र्य): it shapes every conjunct correctly. Mukta is the fallback.
const gotu = Gotu({ variable: "--font-gotu", subsets: ["devanagari"], weight: "400", display: "swap" });
// Calligraphy accents in English: Great Vibes pen script. Marathi accent lines use Gotu in zari ink.
const greatVibes = Great_Vibes({ variable: "--font-greatvibes", subsets: ["latin"], weight: "400", display: "swap" });
// English body text: Plus Jakarta Sans. Marathi body text falls back to Mukta.
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const g = await getContent("general");
  return { title: { default: `${g.siteName} – ${g.tagline}`, template: `%s · ${g.siteName}` }, description: g.metaDescription };
}

export const viewport: Viewport = { themeColor: "#7a1f2b", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const g = await getContent("general");
  return (
    <html lang="en-GB" className={`${mukta.variable} ${playfair.variable} ${gotu.variable} ${jakarta.variable} ${greatVibes.variable}`}>
      <body className="min-h-screen flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 btn btn-primary">
          Skip to content
        </a>
        {g.announcementOn && g.announcement && (
          <div className="nv-khun text-center text-sm font-semibold text-white px-4 py-2">
            {g.announcementHref ? <Link href={g.announcementHref} className="underline underline-offset-4">{g.announcement}</Link> : g.announcement}
          </div>
        )}
        <SiteHeader />
        <main id="main" className="flex-1">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
