import type { Metadata } from "next";
import { upcomingFestivals } from "@/lib/queries";
import { FestivalCard } from "@/components/festival-card";

export const metadata: Metadata = { title: "Festivals" };
export const dynamic = "force-dynamic";

export default async function FestivalsPage() {
  const festivals = await upcomingFestivals(50);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p lang="mr" className="font-display text-saffron">येणारे मेळे</p>
      <h1 className="text-4xl">Upcoming festivals</h1>
      <p className="mt-2 text-muted">Seats are sold in advance for each sitting. Book early for festival weekends.</p>
      {festivals.length ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {festivals.map((f) => <FestivalCard key={f.id} festival={f} />)}
        </div>
      ) : (
        <p className="mt-8 notice">No festivals are open for booking right now. Please check back soon.</p>
      )}
    </div>
  );
}
