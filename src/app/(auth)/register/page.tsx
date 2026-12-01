import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "./register-form";
import { Rangoli } from "@/components/motifs";
import { getContent } from "@/lib/site-content";

export const metadata: Metadata = { title: "Register" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, g] = await Promise.all([searchParams, getContent("general")]);
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 grid gap-10 md:grid-cols-[1fr_1.1fr] items-start">
      <section className="hidden md:block">
        <Rangoli size={150} />
        <h1 className="mt-6 text-4xl">स्वागत आहे!</h1>
        <p className="mt-2 text-xl font-display text-maroon">Welcome to {g.siteName}</p>
        <ul className="mt-6 space-y-3 text-muted">
          <li>🪔 Book seats for unlimited Maharashtrian thali festivals</li>
          <li>🌿 See every dish, with allergens and veg, Jain and halal options</li>
          <li>🎟️ Keep all your bookings and receipts in one place</li>
        </ul>
      </section>
      <section className="card card-kath p-6 sm:p-8">
        <h2 className="text-2xl">Create your account</h2>
        <p className="text-muted mt-1">It takes a minute. Already registered? <Link className="text-saffron font-semibold underline" href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Log in</Link></p>
        <RegisterForm next={next} />
      </section>
    </div>
  );
}
