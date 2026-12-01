import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { sitePhotos } from "@/lib/queries";
import { getContent, lines } from "@/lib/site-content";
import { DishGallery } from "@/components/dish-gallery";
import { KathBorder, RuiPhool } from "@/components/nauvari";
import { Accent } from "@/components/rich-text";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent("ourCook");
  return { title: `Our cook: ${c.name}`, description: c.intro.slice(0, 160) };
}

export default async function OurCookPage() {
  const [c, photos] = await Promise.all([getContent("ourCook"), sitePhotos()]);
  if (!c.enabled) notFound();
  const portfolio = photos.PORTFOLIO;
  const lead = portfolio.find((p) => p.kind === "IMAGE");
  const logo = photos.BRAND.find((p) => p.kind === "IMAGE");
  const story = c.story.replace(/\r\n/g, "\n").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const bigMenu = lines(c.bigMenu);
  const strengths = lines(c.strengths);

  return (
    <article>
      <header className="nv-khun nv-khun-paithani nv-nikya text-cream">
        <KathBorder />
        <div className="relative z-10 mx-auto max-w-6xl px-4 py-12 grid gap-10 lg:grid-cols-[1.2fr_1fr] items-center">
          <div className="rounded-3xl bg-paithani/90 border border-zari/50 p-6 sm:p-8 shadow-2xl">
            {c.eyebrowMr && <p lang="mr" className="calligraphy text-4xl">{c.eyebrowMr}</p>}
            <h1 className="mt-1 text-4xl sm:text-5xl text-cream">{c.name}</h1>
            {c.role && <p className="mt-2 text-lg text-zari-light">{c.role}</p>}
            {c.intro && <p className="mt-5 text-sand text-lg leading-relaxed">{c.intro}</p>}
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/festivals" className="btn btn-zari">Taste her cooking at a mela</Link>
              {portfolio.length > 0 && <a href="#portfolio" className="btn btn-light">See her food</a>}
            </div>
          </div>
          {lead && (
            <figure className="rounded-2xl overflow-hidden border-4 border-zari shadow-2xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={lead.url} alt={lead.alt ?? `A dish cooked by ${c.name}`} className="w-full aspect-[4/3] object-cover" fetchPriority="high" />
              {lead.caption && <figcaption className="px-4 py-2 text-sm text-maroon font-medium">{lead.caption}</figcaption>}
              <KathBorder height={24} teeth="up" />
            </figure>
          )}
        </div>
        <KathBorder teeth="up" />
      </header>

      {c.stats.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-12" aria-label="Experience">
          <ul className={`grid gap-4 sm:grid-cols-2 ${c.stats.length >= 3 ? "lg:grid-cols-3" : ""} ${c.stats.length === 4 ? "xl:grid-cols-4" : ""}`}>
            {c.stats.map((s, i) => (
              <li key={i} className="card card-kath text-center px-4 pt-8 pb-6">
                <p className="font-display text-4xl text-rani">{s.big}</p>
                <p className="mt-1 text-muted">{s.small}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 py-14 grid gap-10 lg:grid-cols-[1.4fr_1fr] items-start" aria-labelledby="story-h">
        <div>
          {c.storyEyebrowMr && <p lang="mr" className="eyebrow">{c.storyEyebrowMr}</p>}
          <h2 id="story-h" className="text-3xl sm:text-4xl"><Accent text={c.storyTitle} /></h2>
          <p className="ornament mt-3 max-w-xs" aria-hidden><RuiPhool /></p>
          <div className="mt-4 space-y-4 text-lg leading-relaxed">{story.map((p, i) => <p key={i}>{p}</p>)}</div>
          {bigMenu.length > 0 && (
            <div className="mt-8 card card-kath card-kath-rani p-6 pt-8">
              <h3 className="text-xl">{c.bigMenuTitle}</h3>
              <ul className="mt-3 flex flex-wrap gap-2">{bigMenu.map((d) => <li key={d} className="badge bg-rani-light text-rani text-sm px-3 py-1">{d}</li>)}</ul>
            </div>
          )}
        </div>
        {(logo || c.brandName) && (
          <aside className="card overflow-hidden text-center">
            <KathBorder height={28} scheme="rani" />
            <div className="p-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logo && <img src={logo.url} alt={logo.alt ?? `${c.brandName} logo`} className="mx-auto w-56 sm:w-64 rounded-2xl" loading="lazy" />}
              {c.brandNameMr && <p lang="hi" className="mt-4 font-marathi text-2xl text-maroon">{c.brandNameMr}</p>}
              {c.brandTagline && <p className="mt-1 text-muted">{c.brandTagline}</p>}
              {c.brandText && <p className="mt-4 text-sm text-muted">{c.brandText}</p>}
            </div>
            <KathBorder height={28} scheme="rani" teeth="up" />
          </aside>
        )}
      </section>

      {(c.cuisines.length > 0 || strengths.length > 0) && (
        <section className="nv-khun-light" aria-labelledby="cuisine-h">
          <KathBorder scheme="hirva" height={30} />
          <div className="mx-auto max-w-6xl px-4 py-14">
            <p lang="mr" className="eyebrow text-center">पाककला</p>
            <h2 id="cuisine-h" className="text-3xl sm:text-4xl text-center"><Accent text={c.cuisinesTitle} /></h2>
            <p className="ornament justify-center mt-3" aria-hidden><RuiPhool /></p>
            <div className="mt-10 grid gap-6 sm:grid-cols-2">
              {c.cuisines.map((x, i) => (
                <div key={i} className="card card-kath p-6 pt-8">
                  <h3 className="text-2xl">{x.en} {x.mr && <span lang="mr" className="text-lg text-rani">{x.mr}</span>}</h3>
                  <p className="mt-2 text-muted leading-relaxed">{x.text}</p>
                </div>
              ))}
            </div>
            {strengths.length > 0 && (
              <div className="mt-8 card card-kath card-kath-rani p-6 pt-8">
                <h3 className="text-xl">In the kitchen</h3>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">{strengths.map((s) => <li key={s} className="flex gap-2"><RuiPhool size={16} className="mt-1 shrink-0" />{s}</li>)}</ul>
              </div>
            )}
          </div>
          <KathBorder scheme="hirva" height={30} teeth="up" />
        </section>
      )}

      {portfolio.length > 0 && (
        <section id="portfolio" className="mx-auto max-w-6xl px-4 py-14 scroll-mt-24" aria-labelledby="portfolio-h">
          <p lang="mr" className="eyebrow">तिच्या स्वयंपाकघरातून</p>
          <h2 id="portfolio-h" className="text-3xl sm:text-4xl"><Accent text={c.portfolioTitle} /></h2>
          {c.portfolioIntro && <p className="mt-2 text-muted max-w-2xl">{c.portfolioIntro}</p>}
          <DishGallery items={portfolio} title={`From ${c.name}’s kitchen`} layout="grid" captions className="mt-8 lg:grid-cols-4" />
        </section>
      )}

      {c.credentials.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-6" aria-labelledby="training-h">
          <h2 id="training-h" className="sr-only">Training and languages</h2>
          <div className={`grid gap-4 sm:grid-cols-2 ${c.credentials.length >= 3 ? "lg:grid-cols-3" : ""}`}>
            {c.credentials.map((x, i) => (
              <div key={i} className="card card-kath p-5 pt-7"><p className="text-sm text-muted">{x.label}</p><p className="font-semibold">{x.value}</p></div>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 pt-10">
        <div className="card overflow-hidden text-center">
          <KathBorder height={30} />
          <div className="nv-butti p-6 sm:p-8">
            <div className="mx-auto max-w-xl rounded-2xl bg-cream/95 px-6 py-6 shadow-sm">
              <h2 className="text-3xl"><Accent text={c.ctaTitle} /></h2>
              {c.ctaText && <p className="mt-2 text-muted">{c.ctaText}</p>}
              <Link href="/festivals" className="btn btn-primary mt-6">See upcoming festivals</Link>
            </div>
          </div>
          <KathBorder height={30} teeth="up" />
        </div>
      </section>
    </article>
  );
}
