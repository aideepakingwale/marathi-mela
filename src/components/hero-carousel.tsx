"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { SlideView } from "@/lib/queries";
import { Rangoli } from "./motifs";
import { KathBorder, RuiPhool, Swash } from "./nauvari";

const THEME_CLASS: Record<string, string> = {
  rani: "nv-khun",
  paithani: "nv-khun nv-khun-paithani",
  hirva: "nv-chaukad nv-chaukad-hirva",
  kali: "nv-chaukad nv-chaukad-kali",
  morpankhi: "nv-khun nv-khun-morpankhi",
  maroon: "nv-chaukad",
};

/** Indian food-label style marks: a green dot for veg, a brown triangle for non-veg. */
function MenuBadge({ kind }: { kind: string }) {
  const box = (color: string, inner: React.ReactNode) => (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden><rect x="1.5" y="1.5" width="19" height="19" rx="3" fill="#fff" stroke={color} strokeWidth="2.2" />{inner}</svg>
  );
  if (kind === "VEG") return <span className="menu-badge">{box("#1f8a3b", <circle cx="11" cy="11" r="5" fill="#1f8a3b" />)}Pure veg</span>;
  if (kind === "NONVEG") return <span className="menu-badge">{box("#7b3f12", <path d="M11 5.5 L16.5 15.5 H5.5 Z" fill="#7b3f12" />)}Non-veg · halal</span>;
  if (kind === "FASTING") return <span className="menu-badge">{box("#d9600b", <path d="M13.5 5.5 a6 6 0 1 0 0 11 a4.6 4.6 0 1 1 0 -11z" fill="#d9600b" />)}<span>Upvas <span lang="mr" className="font-marathi">उपवास</span></span></span>;
  if (kind === "CHAAT") return <span className="menu-badge">{box("#b3125c", <circle cx="11" cy="11" r="5" fill="#b3125c" />)}Chaat counter</span>;
  return null;
}
// Where the smaller dishes sit around the centre dish (percent of the stage)
const SATELLITES = [
  { left: "-2%", top: "2%", size: "34%" },
  { left: "68%", top: "60%", size: "36%" },
  { left: "-4%", top: "60%", size: "30%" },
];

/**
 * The home page carousel: woven Nauvari backgrounds, a calligraphy headline with key points, and a
 * "rangoli stage" where a group of dishes spins in. Autoplay is driven by the progress ring on the
 * active thumbnail, so it stops by itself when paused, hovered, focused or when motion is reduced.
 */
export type CarouselSettings = { autoplay: boolean; intervalSeconds: number; showThumbnails: boolean; showCounter: boolean };

export function HeroCarousel({ slides, siteName, settings }: { slides: SlideView[]; siteName: string; settings: CarouselSettings }) {
  const INTERVAL_MS = settings.intervalSeconds * 1000;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(!settings.autoplay);
  const [hovered, setHovered] = useState(false);
  const startX = useRef<number | null>(null);
  const n = slides.length;
  const go = useCallback((i: number) => setIndex(((i % n) + n) % n), [n]);
  const next = useCallback(() => go(index + 1), [go, index]);
  const prev = useCallback(() => go(index - 1), [go, index]);

  // Reduced motion: no autoplay at all.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
  }, []);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
  };
  const onDown = (e: PointerEvent) => { startX.current = e.clientX; };
  const onUp = (e: PointerEvent) => {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    startX.current = null;
    if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
  };

  const running = !paused && !hovered;
  const state = (i: number) => (i === index ? "active" : (i - index + n) % n <= n / 2 ? "next" : "prev");

  return (
    <section
      className="hero-carousel relative isolate overflow-hidden text-cream"
      aria-roledescription="carousel"
      aria-label={`Featured at ${siteName}`}
      onKeyDown={onKey}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHovered(false); }}
    >
      {/* Woven backgrounds crossfade */}
      {slides.map((s, i) => (
        <div key={s.id} aria-hidden className={`absolute inset-0 -z-20 transition-opacity duration-1000 ${THEME_CLASS[s.theme] ?? THEME_CLASS.rani} ${i === index ? "opacity-100" : "opacity-0"}`} />
      ))}
      <div aria-hidden className="carousel-shade absolute inset-0 -z-10" />

      <div className="mx-auto max-w-6xl px-4 pt-8 pb-6 lg:pt-12">
        <div className="grid items-center gap-6 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
          {/* Text: slides stacked in one grid cell so the height never jumps */}
          <div className="order-2 lg:order-1 grid" aria-live={running ? "off" : "polite"}>
            {slides.map((s, i) => (
              <div
                key={s.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${n}`}
                aria-hidden={i !== index}
                inert={i !== index}
                data-state={state(i)}
                className="slide-text [grid-area:1/1]"
              >
                {s.badge && <div className="mb-3"><MenuBadge kind={s.badge} /></div>}
                {s.eyebrow && (
                  <div>
                    <p lang="mr" className="calligraphy text-3xl sm:text-4xl">{s.eyebrow}</p>
                    <Swash />
                  </div>
                )}
                <h2 className="mt-3 text-4xl sm:text-5xl lg:text-6xl text-cream drop-shadow-[0_2px_10px_rgba(0,0,0,.35)]">
                  {s.title.map((t, k) => (t.accent ? <em key={k}>{t.text}</em> : <span key={k}>{t.text}</span>))}
                </h2>
                {s.subtitle && <p className="mt-4 text-lg text-white/90 max-w-xl">{s.subtitle}</p>}
                {s.points.length > 0 && (
                  <ul className="mt-5 flex flex-wrap gap-2" aria-label="Key points">
                    {s.points.map((p) => (
                      <li key={p} className="point-chip"><RuiPhool size={16} />{p}</li>
                    ))}
                  </ul>
                )}
                {s.ctas.length > 0 && (
                  <div className="mt-7 flex flex-wrap gap-3">
                    {s.ctas.map((c, k) => (
                      <Link key={c.href + k} href={c.href} className={k === 0 ? "btn btn-zari text-lg px-6" : "btn btn-light"}>{c.label}</Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Rangoli stage with the dishes */}
          <div className="order-1 lg:order-2 relative mx-auto w-full max-w-[300px] sm:max-w-[420px] lg:max-w-[540px] aspect-square" aria-hidden>
            <div className="stage-glow absolute inset-[8%] rounded-full" />
            <Rangoli className="stage-rangoli absolute inset-0 m-auto h-full w-full opacity-35" size={540} />
            <div className="stage-ring absolute inset-[7%] rounded-full" />
            {slides.map((s, i) => {
              const [main, ...rest] = s.dishes;
              return (
                <div key={s.id} data-state={state(i)} className="stage-group absolute inset-0">
                  {rest.slice(0, 3).map((d, k) => (
                    <div key={d.id} className="stage-satellite absolute" style={{ left: SATELLITES[k].left, top: SATELLITES[k].top, width: SATELLITES[k].size, transitionDelay: i === index ? `${180 + k * 120}ms` : "0ms" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={d.url} alt="" className="dish-bob w-full" style={{ animationDelay: `${-k * 1.7}s` }} loading={i === 0 ? "eager" : "lazy"} />
                    </div>
                  ))}
                  {main && (
                    <div className="stage-main absolute left-[16%] top-[14%] w-[68%]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={main.url} alt="" className="dish-bob w-full" loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : "auto"} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Controls: dish thumbnails with progress rings, arrows, pause */}
        {n > 1 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className={`flex items-center gap-3 ${settings.showThumbnails ? "" : "sr-only"}`} role="tablist" aria-label="Choose a slide">
              {slides.map((s, i) => {
                const thumb = s.dishes[0];
                const label = s.title.map((t) => t.text).join("");
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={i === index}
                    aria-label={`Slide ${i + 1}: ${label}`}
                    onClick={() => go(i)}
                    className={`thumb relative h-14 w-14 sm:h-16 sm:w-16 rounded-full transition ${i === index ? "scale-110" : "opacity-70 hover:opacity-100"}`}
                  >
                    <span className="absolute inset-[5px] rounded-full bg-cream/95 overflow-hidden grid place-items-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {thumb ? <img src={thumb.url} alt="" className="h-[88%] w-[88%] object-contain" /> : <RuiPhool size={22} />}
                    </span>
                    <svg className="absolute inset-0 -rotate-90" viewBox="0 0 64 64" aria-hidden>
                      <circle cx="32" cy="32" r="30" fill="none" stroke="rgb(255 255 255 / .25)" strokeWidth="3" />
                      {i === index && (
                        <circle
                          key={`${index}-${running}`}
                          cx="32" cy="32" r="30" fill="none" stroke="var(--color-zari)" strokeWidth="3" strokeLinecap="round"
                          className="progress-ring"
                          style={{ animationDuration: `${INTERVAL_MS}ms`, animationPlayState: running ? "running" : "paused" }}
                          onAnimationEnd={next}
                        />
                      )}
                    </svg>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              <p className={`mr-2 font-display italic text-zari-light text-lg tabular-nums ${settings.showCounter ? "" : "hidden"}`} aria-hidden>
                {String(index + 1).padStart(2, "0")} <span className="text-white/50">/ {String(n).padStart(2, "0")}</span>
              </p>
              <button type="button" onClick={prev} className="carousel-btn" aria-label="Previous slide">‹</button>
              <button type="button" onClick={() => setPaused((p) => !p)} className="carousel-btn text-base" aria-label={paused ? "Play slides" : "Pause slides"}>
                {paused ? "▶" : "❚❚"}
              </button>
              <button type="button" onClick={next} className="carousel-btn" aria-label="Next slide">›</button>
            </div>
          </div>
        )}
      </div>
      <KathBorder teeth="up" />
    </section>
  );
}
