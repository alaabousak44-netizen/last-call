"use client";

import { ArrowRight, RefreshCw, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { OfferCard } from "@/components/offers/offer-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { OfferGridSkeleton } from "@/components/ui/skeletons";
import { offersApi } from "@/lib/api";
import { useMarketplaceSync } from "@/lib/live-sync";
import type { OfferItem } from "@/lib/types";

export function FeaturedOffers() {
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reloadNonce, setReloadNonce] = useState(0);

  const loadFeatured = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useMarketplaceSync(loadFeatured);

  useEffect(() => {
    let active = true;
    offersApi
      .listPublic({
        availableOnly: true,
        sortBy: "newest",
        limit: 6,
      })
      .then((response) => {
        if (active) {
          setOffers(response.items);
          setError(null);
        }
      })
      .catch(() => {
        if (active) {
          setError(
            "Could not load live surplus offers right now. Make sure the LastCall API is running.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadNonce]);

  if (isLoading) {
    return <OfferGridSkeleton count={6} />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-[#DCD9CC] bg-white p-8 text-center space-y-4"
      >
        <p className="text-sm text-[#4E5C53]">{error}</p>
        <Button variant="secondary" size="sm" onClick={() => void loadFeatured()}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry loading offers
        </Button>
      </div>
    );
  }

  if (offers.length === 0) {
    return (
      <EmptyState
        icon={<UtensilsCrossed className="h-6 w-6" aria-hidden="true" />}
        title="Fresh surplus baskets are being prepared"
        description="Local partner bakeries and restaurants post offers throughout the day. Register as a partner to publish the first basket!"
        action={
          <Link
            href="/register?role=PARTNER"
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#173F35] px-5 text-sm font-semibold text-white hover:bg-[#102D25] transition-colors"
          >
            Become a partner
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {offers.map((offer) => (
        <OfferCard key={offer.id} offer={offer} />
      ))}
    </div>
  );
}
