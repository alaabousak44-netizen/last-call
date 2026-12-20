"use client";

import { useCallback, useEffect, useState } from "react";
import { offersApi } from "@/lib/api";
import { useMarketplaceSync } from "@/lib/live-sync";
import type { MarketplaceStatsResponse } from "@/lib/types";

export function HeroLiveStats() {
  const [stats, setStats] = useState<MarketplaceStatsResponse | null>(null);
  const [nonce, setNonce] = useState(0);

  const refresh = useCallback(() => {
    setNonce((n) => n + 1);
  }, []);

  useMarketplaceSync(refresh);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    offersApi
      .getStats({ signal: controller.signal })
      .then((res) => {
        if (active) setStats(res);
      })
      .catch(() => {
        // Keep graceful fallback when API is temporarily unreachable
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [nonce]);

  return (
    <div className="mt-5 grid grid-cols-3 gap-3">
      <div className="rounded-2xl bg-white/10 p-3.5">
        <p className="font-mono-tabular text-xl font-bold text-[#8FBF70]">
          {stats !== null ? (stats.avgDiscountPercent > 0 ? `-${stats.avgDiscountPercent}%` : "0%") : "—"}
        </p>
        <p className="mt-0.5 text-[11px] text-[#E7F2DF]/85">Live avg. savings</p>
      </div>
      <div className="rounded-2xl bg-white/10 p-3.5">
        <p className="font-mono-tabular text-xl font-bold text-[#F28B62]">
          {stats !== null ? stats.activeOffersCount : "—"}
        </p>
        <p className="mt-0.5 text-[11px] text-[#E7F2DF]/85">Active offers now</p>
      </div>
      <div className="rounded-2xl bg-white/10 p-3.5">
        <p className="font-mono-tabular text-xl font-bold text-white">
          {stats !== null ? stats.partnerBusinessesCount : "—"}
        </p>
        <p className="mt-0.5 text-[11px] text-[#E7F2DF]/85">
          Local partner{stats?.partnerBusinessesCount === 1 ? "" : "s"}
        </p>
      </div>
    </div>
  );
}
