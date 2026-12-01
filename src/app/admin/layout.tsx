import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getContent } from "@/lib/site-content";
import { ADMIN_NAV } from "./admin-nav";
import { MarathiTyping } from "@/components/marathi-typing";

export async function generateMetadata(): Promise<Metadata> {
  const g = await getContent("general");
  return { title: { default: "Admin", template: `%s · Admin · ${g.siteName}` }, robots: { index: false } };
}



export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 grid gap-6 lg:grid-cols-[220px_1fr]">
      <aside className="lg:sticky lg:top-24 self-start card-kath nv-khun-light rounded-2xl border border-zari/40 shadow-md p-4 pt-6">
        <p className="text-xs uppercase tracking-wide text-muted">Signed in as</p>
        <p className="font-semibold">{admin.name}</p>
        <nav aria-label="Admin" className="mt-4 flex lg:flex-col gap-1 overflow-x-auto pb-2">
          <Link href="/admin" className="rounded-lg px-3 py-2 hover:bg-white hover:shadow-sm hover:text-rani whitespace-nowrap font-medium border-l-4 border-transparent hover:border-rani">
            <span aria-hidden className="mr-2">🏠</span>Dashboard
          </Link>
          {ADMIN_NAV.map((g) => (
            <div key={g.group} className="flex lg:flex-col gap-1 lg:mt-3">
              <p className="hidden lg:block px-3 text-[11px] font-bold uppercase tracking-widest text-rani/80">{g.group}</p>
              {g.items.map((i) => (
                <Link key={i.href} href={i.href} className="rounded-lg px-3 py-1.5 hover:bg-white hover:shadow-sm hover:text-rani whitespace-nowrap font-medium border-l-4 border-transparent hover:border-rani">
                  <span aria-hidden className="mr-2">{i.icon}</span>{i.label}
                </Link>
              ))}
            </div>
          ))}
          <Link href="/" className="lg:mt-3 rounded-lg px-3 py-1.5 text-sm text-muted hover:text-rani whitespace-nowrap">↗ View the site</Link>
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
      <MarathiTyping />
    </div>
  );
}
