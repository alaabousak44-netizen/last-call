import type { Metadata } from "next";
import { Suspense } from "react";
import { ExploreOffersClient } from "@/components/offers/explore-offers-client";
import { OfferGridSkeleton } from "@/components/ui/skeletons";
import { UI_COPY } from "@/lib/copy";

export const metadata: Metadata = {
  title: "Explore Offers",
  description: UI_COPY.explore.subtitle,
};

export default function ExploreOffersPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#173F35]">
          Local Surplus Marketplace
        </p>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl text-[#202923]">
          {UI_COPY.explore.title}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#4E5C53]">{UI_COPY.explore.subtitle}</p>
      </div>

      <Suspense fallback={<OfferGridSkeleton count={6} />}>
        <ExploreOffersClient />
      </Suspense>
    </div>
  );
}
