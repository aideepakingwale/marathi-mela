import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { logoutAction } from "@/app/(auth)/actions";
import { Rangoli } from "./motifs";
import { Wordmark } from "./wordmark";
import { getContent } from "@/lib/site-content";

export async function SiteHeader() {
  const [user, g, cook] = await Promise.all([currentUser(), getContent("general"), getContent("ourCook")]);
  return (
    <header className="bg-white/90 backdrop-blur sticky top-0 z-40 border-b border-sand">
      <div className="nauvari-band" />
      <div className="mx-auto max-w-6xl px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link href="/" className="flex items-center gap-2 no-underline" aria-label={`${g.siteName} home`}>
          <Rangoli size={40} />
          <span className="leading-tight">
            <Wordmark className="block h-7 sm:h-8 w-auto" />
            <span className="block text-sm text-rani font-marathi mt-0.5" lang="mr">{g.siteNameMr}</span>
          </span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-5 text-[0.95rem] font-medium">
          <Link href="/festivals" className="hover:text-saffron">Festivals</Link>
          <Link href="/#menu" className="hover:text-saffron">Menu</Link>
          {cook.enabled && <Link href="/our-cook" className="hover:text-saffron">Our cook</Link>}
          <Link href="/#how" className="hover:text-saffron">How it works</Link>
          <Link href="/#faq" className="hover:text-saffron">FAQ</Link>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {user ? (
            <>
              {user.role === "ADMIN" && <Link href="/admin" className="btn btn-secondary btn-sm">Admin</Link>}
              <Link href="/account" className="btn btn-secondary btn-sm">My bookings</Link>
              <form action={logoutAction}>
                <button className="text-sm underline text-muted hover:text-maroon" type="submit">Log out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm font-semibold hover:text-saffron">Log in</Link>
              <Link href="/register" className="btn btn-primary btn-sm">Register</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
