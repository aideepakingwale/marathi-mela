import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot your password?", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="card card-kath p-6 sm:p-8">
        <h1 className="text-3xl">Forgot your password?</h1>
        <p className="text-muted mt-1">Enter the email you registered with and we’ll send you a link to choose a new one.</p>
        <ForgotForm />
        <p className="text-sm mt-6"><Link href="/login" className="underline">← Back to log in</Link></p>
      </div>
    </div>
  );
}
