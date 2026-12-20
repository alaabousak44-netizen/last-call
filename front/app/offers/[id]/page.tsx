import { Suspense } from "react";
import { OfferDetailClient } from "@/components/offers/offer-detail-client";

async function OfferDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OfferDetailClient offerId={id} />;
}

export default function OfferDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 animate-pulse">
          <div className="h-5 w-32 rounded bg-[#EFECE1] mb-6" />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 aspect-[16/10] rounded-2xl bg-[#EFECE1]" />
            <div className="lg:col-span-5 h-96 rounded-2xl bg-white border border-[#DCD9CC]" />
          </div>
        </div>
      }
    >
      <OfferDetailContent params={params} />
    </Suspense>
  );
}
