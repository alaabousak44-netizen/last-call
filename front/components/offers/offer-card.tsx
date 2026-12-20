import { Clock, MapPin, Package } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { OfferImage } from "@/components/ui/offer-image";
import { UI_COPY } from "@/lib/copy";
import { formatPickupWindow, formatTry } from "@/lib/format";
import type { OfferItem } from "@/lib/types";

export function OfferCard({ offer }: { offer: OfferItem }) {
  const isLowStock = offer.availableQuantity > 0 && offer.availableQuantity <= 3;
  const isSoldOut = offer.availableQuantity === 0;

  return (
    <Link
      href={`/offers/${offer.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#DCD9CC] bg-white transition-all duration-200 hover:border-[#173F35]/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8F6EF]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#EFECE1]">
        <OfferImage
          src={offer.imageUrl}
          alt={offer.title}
          category={offer.category}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />

        <div className="absolute left-3 top-3 flex items-center gap-2">
          <span className="font-mono-tabular inline-flex items-center rounded-full bg-[#F28B62] px-2.5 py-1 text-xs font-bold text-[#202923] shadow-xs">
            -{offer.discountPercent}%
          </span>
          {isSoldOut ? (
            <Badge tone="danger">Sold out</Badge>
          ) : isLowStock ? (
            <Badge tone="amber">Only {offer.availableQuantity} left</Badge>
          ) : null}
        </div>

        <div className="absolute right-3 top-3">
          <span className="inline-flex items-center rounded-full bg-[#173F35]/90 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
            {UI_COPY.categories[offer.category].label}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4E5C53]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#173F35]" aria-hidden="true" />
          <span className="truncate">{offer.business.name}</span>
          <span aria-hidden="true">•</span>
          <span className="shrink-0">{offer.business.city}</span>
        </div>

        <h3 className="mt-2 font-display text-lg leading-snug text-[#202923] group-hover:text-[#173F35] transition-colors line-clamp-2">
          {offer.title}
        </h3>

        <p className="mt-1.5 text-sm text-[#4E5C53] line-clamp-2 leading-relaxed">
          {offer.description}
        </p>

        <div className="mt-4 space-y-1.5 text-xs text-[#4E5C53]">
          <div className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#173F35]" aria-hidden="true" />
            <span className="truncate">{formatPickupWindow(offer.pickupStartAt, offer.pickupEndAt)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Package className="h-3.5 w-3.5 shrink-0 text-[#173F35]" aria-hidden="true" />
            <span>
              {isSoldOut
                ? "All baskets reserved"
                : `${offer.availableQuantity} of ${offer.totalQuantity} baskets available`}
            </span>
          </div>
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-end justify-between border-t border-[#EFECE1] pt-3.5">
            <div>
              <span className="font-mono-tabular block text-xs text-[#4E5C53] line-through">
                {formatTry(offer.originalPriceKurus)}
              </span>
              <span className="font-mono-tabular text-lg font-bold text-[#173F35]">
                {formatTry(offer.discountedPriceKurus)}
              </span>
            </div>
            <span className="inline-flex items-center rounded-xl bg-[#E7F2DF] px-3 py-1.5 text-xs font-semibold text-[#173F35] group-hover:bg-[#173F35] group-hover:text-white transition-colors">
              {isSoldOut ? "View details" : "Reserve"}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
