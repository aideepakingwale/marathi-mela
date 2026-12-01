import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { OfferForm } from "../offer-form";

export default async function EditOfferPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [offer, festivals] = await Promise.all([
    db.offer.findUnique({ where: { id } }),
    db.festival.findMany({ select: { id: true, title: true }, orderBy: { startsAt: "asc" } }),
  ]);
  if (!offer) notFound();
  return (
    <div className="space-y-6 max-w-4xl">
      <Link href="/admin/offers" className="text-sm underline text-muted">← Offers</Link>
      <h1 className="text-3xl">{offer.name}</h1>
      <OfferForm offer={offer} festivals={festivals} />
    </div>
  );
}
