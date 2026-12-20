"use client";

import { UtensilsCrossed } from "lucide-react";
import { useState } from "react";
import type { OfferCategory } from "@/lib/types";

const FALLBACK_BG: Record<OfferCategory, string> = {
  BAKERY: "from-[#EFECE1] to-[#E5D7BC]",
  MEALS: "from-[#E7F2DF] to-[#CFE4C0]",
  PASTRIES: "from-[#FBE5D8] to-[#F3CBB6]",
  GROCERIES: "from-[#E5F0E3] to-[#C8DFC2]",
  OTHER: "from-[#EFECE1] to-[#DCD9CC]",
};

export function OfferImage({
  src,
  alt,
  category = "OTHER",
  className = "",
}: {
  src?: string | null;
  alt: string;
  category?: OfferCategory;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br ${FALLBACK_BG[category]} text-[#173F35]/70 ${className}`}
      >
        <UtensilsCrossed className="h-9 w-9 mb-1.5" aria-hidden="true" />
        <span className="text-xs font-medium tracking-wide uppercase">LastCall Surplus</span>
      </div>
    );
  }

  return (
    // Using standard img so partner-supplied external URLs never trigger Next.js hostname runtime exceptions
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
