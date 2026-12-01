import Link from "next/link";
import { homeSlides, upcomingFestivals, menuHighlights, sitePhotos } from "@/lib/queries";
import { getContent } from "@/lib/site-content";
import { HeroCarousel } from "@/components/hero-carousel";
import { FestivalCard } from "@/components/festival-card";
import { Rangoli, ThaliArt, Toran } from "@/components/motifs";
import { DietMark, DishFlags } from "@/components/dish-tags";
import { NauvariFigure, PeacockMotif, PhetaFigure } from "@/components/attire";
import { KathBorder, RuiPhool } from "@/components/nauvari";
import { DishGallery } from "@/components/dish-gallery";
import { RealPhoto } from "@/components/real-photo";
import { Accent } from "@/components/rich-text";

export const dynamic = "force-dynamic";

const DEVANAGARI_DIGITS = "०१२३४५६७८९";
const mrNumber = (n: number) => String(n).split("").map((d) => DEVANAGARI_DIGITS[Number(d)]).join("");

export default async function Home() {
  const [festivals, dishes, photos, slides, g, home, carousel, cook] = await Promise.all([
    upcomingFestivals(6), menuHighlights(), sitePhotos(), homeSlides(),
    getContent("general"), getContent("home"), getContent("carousel"), getContent("ourCook"),
  ]);
  const show = home.show;
  const hero = photos.HERO.find((p) => p.kind === "IMAGE");
  const attire = ([["NAUVARI", "Nauvari", "नऊवारी"], ["PAITHANI", "Paithani", "पैठणी"], ["PHETA", "Pheta", "फेटा"]] as const)
    .map(([slot, en, mr]) => ({ en, mr, photo: photos[slot].find((p) => p.kind === "IMAGE") }))
    .filter((a) => a.photo);

  // Used only when there are no active slides
  const heroText = (dark: boolean) => (
    <>
      <p lang="mr" className={dark ? "calligraphy text-3xl" : "eyebrow text-2xl"}>{g.taglineMr}</p>
      <h1 className={`mt-2 text-4xl sm:text-5xl lg:text-6xl ${dark ? "drop-shadow" : ""}`}>Maharashtrian food festivals, cooked at <em>home</em></h1>
      <p className={`mt-5 text-lg max-w-xl ${dark ? "text-white/90" : "text-muted"}`}>
        Book a seat at our weekend food melas in west London: an unlimited Marathi thali, served pangat-style with the warmth of a family feast.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/festivals" className={`btn ${dark ? "btn-zari" : "btn-primary"} text-lg px-6`}>See upcoming festivals</Link>
        {cook.enabled && <Link href="/our-cook" className={`btn ${dark ? "btn-light" : "btn-secondary"}`}>Meet our cook</Link>}
      </div>
    </>
  );

  return (
    <>
      {slides.length > 0 ? (
        <HeroCarousel slides={slides} siteName={g.siteName} settings={carousel} />
      ) : hero && /\.(png|webp)$/.test(hero.url) ? (
        <section className="relative overflow-hidden nv-butti">
          <div className="mx-auto max-w-6xl px-4 pt-10 pb-14 grid gap-8 md:grid-cols-[1.1fr_1fr] items-center">
            <div>{heroText(false)}</div>
            <figure className="relative mx-auto w-full max-w-md">
              <Rangoli className="absolute inset-0 m-auto w-full h-full opacity-25 scale-110" size={460} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={hero.url} alt={hero.alt ?? "A dish from our kitchen"} fetchPriority="high" className="relative w-full drop-shadow-[0_24px_30px_rgba(60,30,10,0.35)]" />
            </figure>
          </div>
          <KathBorder teeth="up" />
        </section>
      ) : hero ? (
        <section className="photo-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={hero.url} alt={hero.alt ?? "A Maharashtrian thali"} fetchPriority="high" />
          <div className="mx-auto max-w-6xl px-4 py-20 sm:py-28 lg:py-36"><div className="max-w-2xl">{heroText(true)}</div></div>
          {hero.credit && <p className="absolute bottom-12 right-3 text-[11px] text-white/70">{hero.credit}</p>}
          <KathBorder teeth="up" />
        </section>
      ) : (
        <section className="relative overflow-hidden nv-butti">
          <Toran className="w-full h-12 sm:h-16" />
          <div className="mx-auto max-w-6xl px-4 pb-14 pt-6 grid gap-10 md:grid-cols-[1.2fr_1fr] items-center">
            <div>{heroText(false)}</div>
            <div className="relative mx-auto w-64 sm:w-80 md:w-full max-w-sm">
              <Rangoli className="absolute -top-6 -left-6 opacity-70" size={110} />
              <ThaliArt className="w-full drop-shadow-xl" />
            </div>
          </div>
          <KathBorder teeth="up" />
        </section>
      )}

      {show.festivals && (
        <section className="mx-auto max-w-6xl px-4 py-14" aria-labelledby="festivals-h">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              {home.festivalsEyebrow && <p lang="mr" className="eyebrow">{home.festivalsEyebrow}</p>}
              <h2 id="festivals-h" className="text-3xl sm:text-4xl"><Accent text={home.festivalsTitle} /></h2>
            </div>
            <Link href="/festivals" className="font-semibold text-saffron underline">All festivals</Link>
          </div>
          {festivals.length ? (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{festivals.map((f) => <FestivalCard key={f.id} festival={f} />)}</div>
          ) : (
            <p className="mt-8 notice">New festivals are coming soon. Register to hear first.</p>
          )}
        </section>
      )}

      {show.cook && cook.enabled && (
        <section className="mx-auto max-w-6xl px-4 pb-14" aria-labelledby="cook-h">
          <div className="card card-kath card-kath-rani grid gap-6 p-6 pt-9 sm:p-8 sm:pt-10 md:grid-cols-[auto_1fr_auto] items-center">
            {photos.BRAND[0] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photos.BRAND[0].url} alt={photos.BRAND[0].alt ?? "Brand logo"} className="mx-auto h-32 w-32 rounded-2xl object-cover" loading="lazy" />
            )}
            <div>
              {home.cookEyebrow && <p lang="mr" className="eyebrow">{home.cookEyebrow}</p>}
              <h2 id="cook-h" className="text-3xl"><Accent text={home.cookTitle} /></h2>
              {home.cookText && <p className="mt-2 text-muted">{home.cookText}</p>}
            </div>
            <Link href="/our-cook" className="btn btn-secondary whitespace-nowrap">Meet our cook</Link>
          </div>
        </section>
      )}

      {show.expect && home.expect.length > 0 && (
        <section className="nv-khun-light" aria-labelledby="expect-h">
          <KathBorder scheme="rani" height={28} />
          <div className="mx-auto max-w-6xl px-4 py-14">
            <h2 id="expect-h" className="text-3xl sm:text-4xl text-center"><Accent text={home.expectTitle} /></h2>
            {home.expectEyebrow && <p lang="mr" className="text-center eyebrow mt-1">{home.expectEyebrow}</p>}
            <p className="ornament justify-center mt-3" aria-hidden><RuiPhool /></p>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {home.expect.map((x, i) => (
                <div key={i} className="card card-kath text-center px-4 pt-8 pb-6">
                  <div className="mx-auto h-16 w-16 rounded-full nv-khun grid place-items-center text-3xl ring-2 ring-zari ring-offset-2" aria-hidden>{x.icon || "✿"}</div>
                  <h3 className="mt-4 text-xl">{x.title}</h3>
                  {x.mr && <p lang="mr" className="text-sm text-saffron">{x.mr}</p>}
                  <p className="mt-2 text-muted">{x.text}</p>
                </div>
              ))}
            </div>
          </div>
          <KathBorder scheme="rani" teeth="up" height={28} />
        </section>
      )}

      {show.dress && (attire.length > 0 ? (
        <section className="nv-khun nv-khun-paithani nv-nikya text-cream" aria-labelledby="dress-h">
          <KathBorder />
          <div className="mx-auto max-w-6xl px-4 py-16">
            <div className="relative z-10 text-center max-w-2xl mx-auto rounded-3xl bg-paithani/90 border border-zari/50 px-6 py-7 shadow-2xl">
              <p lang="mr" className="calligraphy text-3xl">नऊवारी, पैठणी आणि फेटा</p>
              <h2 id="dress-h" className="mt-1 text-3xl sm:text-4xl text-cream">Come dressed for the <em>mela</em></h2>
              <p className="ornament justify-center my-4" aria-hidden><RuiPhool /></p>
              <p className="text-sand">A mela is a celebration, so dress like it if you’d like to: a nine-yard nauvari, a Paithani silk with its peacock-and-lotus zari border, or a saffron pheta. Always welcome, never required.</p>
            </div>
            <div className={`relative z-10 mt-10 grid gap-6 ${attire.length === 1 ? "max-w-md mx-auto" : attire.length === 2 ? "sm:grid-cols-2 max-w-3xl mx-auto" : "sm:grid-cols-3"}`}>
              {attire.map((a) => <RealPhoto key={a.en} photo={a.photo!} label={`${a.en} · ${a.mr}`} imgClassName="aspect-[3/4]" className="card-lift" />)}
            </div>
          </div>
          <KathBorder teeth="up" />
        </section>
      ) : (
        <section className="nv-padar nv-nikya" aria-labelledby="dress-h">
          <KathBorder />
          <div className="mx-auto max-w-6xl px-4 py-12 grid gap-6 lg:grid-cols-[1fr_2fr_1fr] items-end">
            <NauvariFigure className="hidden lg:block mx-auto h-80 w-auto drop-shadow-2xl" />
            <div className="rounded-3xl bg-cream/95 p-6 sm:p-8 text-center shadow-2xl border-2 border-zari self-center">
              <PeacockMotif className="mx-auto" size={56} />
              <p lang="mr" className="eyebrow text-2xl">नऊवारी, पैठणी आणि फेटा</p>
              <h2 id="dress-h" className="mt-1 text-3xl sm:text-4xl">Come dressed for the <em>mela</em></h2>
              <p className="mt-4 text-muted">A mela is a celebration, so dress like it if you’d like to: a nine-yard nauvari, a Paithani silk, or a saffron pheta. Always welcome, never required.</p>
            </div>
            <PhetaFigure className="hidden lg:block mx-auto h-80 w-auto drop-shadow-2xl" />
          </div>
          <KathBorder teeth="up" />
        </section>
      ))}

      {show.kitchen && photos.ATMOSPHERE.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-14" aria-labelledby="moments-h">
          {home.kitchenEyebrow && <p lang="mr" className="eyebrow">{home.kitchenEyebrow}</p>}
          <h2 id="moments-h" className="text-3xl sm:text-4xl"><Accent text={home.kitchenTitle} /></h2>
          <DishGallery items={photos.ATMOSPHERE} title={home.kitchenTitle.replace(/\*/g, "")} layout="grid" captions className="mt-8" />
        </section>
      )}

      {show.menu && (
        <section id="menu" className="mx-auto max-w-6xl px-4 py-14" aria-labelledby="menu-h">
          {home.menuEyebrow && <p lang="mr" className="eyebrow">{home.menuEyebrow}</p>}
          <h2 id="menu-h" className="text-3xl sm:text-4xl"><Accent text={home.menuTitle} /></h2>
          {home.menuIntro && <p className="mt-2 text-muted max-w-2xl">{home.menuIntro}</p>}
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dishes.map((d) => (
              <li key={d.id} className="card card-lift overflow-hidden border-b-4 border-b-hirva">
                {d.gallery.length > 0 ? <DishGallery items={d.gallery} title={d.name} className="block w-full aspect-[4/3] !rounded-none" /> : <KathBorder height={26} scheme="rani" />}
                <div className="p-5">
                  <div className="flex items-center gap-2"><DietMark diet={d.diet} /><h3 className="text-xl">{d.name}</h3></div>
                  {d.nameMr && <p lang="mr" className="text-maroon/80">{d.nameMr}</p>}
                  <p className="mt-2 text-muted text-sm">{d.description}</p>
                  <div className="mt-3"><DishFlags item={d} /></div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {show.how && home.how.length > 0 && (
        <section id="how" className="nv-chaukad text-cream" aria-labelledby="how-h">
          <KathBorder scheme="hirva" />
          <div className="mx-auto max-w-6xl px-4 py-14">
            <h2 id="how-h" className="text-3xl sm:text-4xl text-turmeric"><Accent text={home.howTitle} /></h2>
            <ol className={`mt-8 grid gap-6 sm:grid-cols-2 ${home.how.length >= 3 ? "lg:grid-cols-3" : ""}`}>
              {home.how.map((x, i) => (
                <li key={i} className="card-kath rounded-2xl bg-maroon-dark/85 p-6 pt-8 border border-zari/40 shadow-xl">
                  <span lang="mr" className="font-marathi text-4xl zari-text" aria-hidden>{mrNumber(i + 1)}</span>
                  <h3 className="mt-2 text-xl text-cream">{x.title}</h3>
                  <p className="mt-2 text-sand">{x.text}</p>
                </li>
              ))}
            </ol>
          </div>
          <KathBorder scheme="hirva" teeth="up" />
        </section>
      )}

      {show.faq && home.faq.length > 0 && (
        <section id="faq" className="mx-auto max-w-3xl px-4 py-14" aria-labelledby="faq-h">
          <h2 id="faq-h" className="text-3xl sm:text-4xl text-center"><Accent text={home.faqTitle} /></h2>
          <div className="mt-8 space-y-3">
            {home.faq.map((f, i) => (
              <details key={i} className="card p-5 group open:border-l-4 open:border-l-rani">
                <summary className="cursor-pointer font-semibold text-lg list-none flex justify-between items-center gap-4">
                  {f.q}
                  <span className="text-saffron transition group-open:rotate-45 text-2xl" aria-hidden>+</span>
                </summary>
                <p className="mt-3 text-muted whitespace-pre-line">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      {show.cta && (
        <section className="mx-auto max-w-6xl px-4">
          <div className="card overflow-hidden text-center">
            <KathBorder height={30} />
            <div className="nv-butti p-6 sm:p-8">
              <div className="mx-auto max-w-xl rounded-2xl bg-cream/95 px-6 py-6 shadow-sm">
                <h2 className="text-3xl"><Accent text={home.ctaTitle} /></h2>
                {home.ctaText && <p className="mt-2 text-muted">{home.ctaText}</p>}
                {home.ctaLabel && home.ctaHref && <Link href={home.ctaHref} className="btn btn-primary mt-6">{home.ctaLabel}</Link>}
              </div>
            </div>
            <KathBorder height={30} teeth="up" />
          </div>
        </section>
      )}
    </>
  );
}
