"use client";

import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, use, useEffect, useState } from "react";
import { OfferForm } from "@/components/offers/offer-form";
import { DashboardSkeleton } from "@/components/ui/skeletons";
import { useAuth } from "@/context/auth-context";
import { offersApi } from "@/lib/api";
import type { OfferItem } from "@/lib/types";

function EditOfferLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();

  const [offer, setOffer] = useState<OfferItem | null>(null);
  const [loadingOffer, setLoadingOffer] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?next=/partner/offers/${id}/edit`);
    } else if (!authLoading && user && user.role !== "PARTNER") {
      router.replace("/dashboard");
    }
  }, [authLoading, user, router, id]);

  useEffect(() => {
    if (!user || user.role !== "PARTNER") return;
    let active = true;
    offersApi
      .getById(id)
      .then(({ offer: fetched }) => {
        if (!active) return;
        if (user.business && fetched.businessId !== user.business.id) {
          setError("You do not have permission to edit an offer belonging to another business.");
          return;
        }
        setError(null);
        setOffer(fetched);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load offer.");
        }
      })
      .finally(() => {
        if (active) setLoadingOffer(false);
      });
    return () => {
      active = false;
    };
  }, [user, id]);

  if (authLoading || !user || user.role !== "PARTNER" || loadingOffer) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <DashboardSkeleton />
      </div>
    );
  }

  if (error || !offer) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#B91C1C]">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl text-[#202923]">Unable to edit offer</h1>
        <p className="text-sm text-[#4E5C53]">{error ?? "Offer not found."}</p>
        <Link
          href="/partner"
          className="inline-flex h-10 items-center rounded-xl bg-[#173F35] px-5 text-sm font-semibold text-white"
        >
          Return to Partner Studio
        </Link>
      </div>
    );
  }

  return <OfferForm mode="edit" initialOffer={offer} />;
}

export default function EditOfferPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-10">
          <DashboardSkeleton />
        </div>
      }
    >
      <EditOfferLoader params={params} />
    </Suspense>
  );
}
