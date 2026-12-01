import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="card card-kath p-6 sm:p-8">
        <p lang="mr" className="text-saffron font-display text-lg">नमस्कार!</p>
        <h1 className="text-3xl">Log in</h1>
        <p className="text-muted mt-1">New here? <Link className="text-saffron font-semibold underline" href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link></p>
        <LoginForm next={next} />
      </div>
    </div>
  );
}
