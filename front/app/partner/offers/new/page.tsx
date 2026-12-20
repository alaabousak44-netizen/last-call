"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { OfferForm } from "@/components/offers/offer-form";
import { DashboardSkeleton } from "@/components/ui/skeletons";
import { useAuth } from "@/context/auth-context";

export default function NewOfferPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login?next=/partner/offers/new");
    } else if (!isLoading && user && user.role !== "PARTNER") {
      router.replace("/dashboard");
    }
  }, [isLoading, user, router]);

  if (isLoading || !user || user.role !== "PARTNER") {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <DashboardSkeleton />
      </div>
    );
  }

  return <OfferForm mode="create" />;
}
