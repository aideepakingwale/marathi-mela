import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { SlideForm } from "../slide-form";

export const metadata = { title: "New slide" };

export default async function NewSlidePage() {
  await requireAdmin();
  const festivals = await db.festival.findMany({ orderBy: { startsAt: "desc" }, select: { id: true, title: true } });
  return (
    <div className="space-y-6 max-w-3xl">
      <Link href="/admin/slides" className="text-sm underline text-muted">← Home slides</Link>
      <h1 className="text-3xl">New slide</h1>
      <p className="text-muted">Create the slide first, then add its dishes.</p>
      <SlideForm festivals={festivals} />
    </div>
  );
}
