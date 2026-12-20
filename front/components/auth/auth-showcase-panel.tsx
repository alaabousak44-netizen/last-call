"use client";

import {
  Clock,
  Leaf,
  MapPin,
  Percent,
  Phone,
  ShieldCheck,
  Store,
  Ticket,
  Timer,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { OfferImage } from "@/components/ui/offer-image";

const RESCUE_PASS_IMAGE =
  "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=900&q=80";

export function AuthModeTabs({
  active,
  nextPath,
}: {
  active: "login" | "register";
  nextPath?: string | null;
}) {
  const qs = nextPath ? `?next=${encodeURIComponent(nextPath)}` : "";

  return (
    <nav
      aria-label="Authentication mode"
      className="inline-grid grid-cols-2 rounded-2xl border border-[#DCD9CC] bg-[#EFECE1] p-1"
    >
      <Link
        href={`/login${qs}`}
        aria-current={active === "login" ? "page" : undefined}
        className={`inline-flex h-10 items-center justify-center rounded-xl px-5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] ${
          active === "login"
            ? "bg-white text-[#173F35] shadow-xs"
            : "text-[#4E5C53] hover:text-[#202923]"
        }`}
      >
        Sign In
      </Link>
      <Link
        href={`/register${qs}`}
        aria-current={active === "register" ? "page" : undefined}
        className={`inline-flex h-10 items-center justify-center rounded-xl px-5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] ${
          active === "register"
            ? "bg-white text-[#173F35] shadow-xs"
            : "text-[#4E5C53] hover:text-[#202923]"
        }`}
      >
        Create Account
      </Link>
    </nav>
  );
}

export interface PartnerPreviewData {
  name: string;
  city: string;
  address: string;
  phone: string;
  description: string;
  imageUrl: string;
}

export function AuthShowcasePanel({
  mode,
  title,
  subtitle,
  partnerPreview,
  children,
}: {
  mode: "login" | "customer" | "partner";
  title: string;
  subtitle: string;
  partnerPreview?: PartnerPreviewData;
  children?: ReactNode;
}) {
  return (
    <aside className="relative flex flex-col justify-between overflow-hidden bg-[#173F35] p-6 text-[#F8F6EF] sm:p-8 lg:col-span-5 lg:p-9">
      {/* Subtle architectural dot texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage: "radial-gradient(#E7F2DF 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      />
      {/* Warm organic glow in corner */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#8FBF70]/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-20 h-64 w-64 rounded-full bg-[#F28B62]/14 blur-3xl"
      />

      <div className="relative space-y-6">
        {/* Brand Badge */}
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8FBF70] text-[#173F35] shadow-xs">
              <Leaf className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-lg leading-none text-white">LastCall</p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8FBF70]">
                {mode === "partner" ? "Partner Onboarding" : "Turkey Food Rescue"}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#E7F2DF]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#8FBF70]" aria-hidden="true" />
            {mode === "partner" ? "Zero Setup Fee" : "Istanbul • Izmir • Ankara"}
          </span>
        </div>

        {/* Editorial Headline */}
        <div>
          <h1 className="font-display text-3xl leading-[1.12] tracking-tight text-white sm:text-[2.15rem]">
            {title}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#E7F2DF]/85">{subtitle}</p>
        </div>

        {/* Interactive Centerpiece Card */}
        {mode === "partner" && partnerPreview ? (
          <div
            aria-label="Live storefront preview"
            className="overflow-hidden rounded-2xl border border-white/15 bg-[#F8F6EF] text-[#202923] shadow-lg"
          >
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#EFECE1]">
              <OfferImage
                src={partnerPreview.imageUrl.trim() || null}
                alt={partnerPreview.name.trim() || "Partner storefront preview"}
                category="BAKERY"
                className="h-full w-full"
              />
              <span className="inline-flex items-center gap-1.5 absolute left-3 top-3 rounded-full bg-[#173F35] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8FBF70]">
                <Store className="h-3 w-3" aria-hidden="true" />
                Live Storefront Preview
              </span>
              <span className="absolute right-3 top-3 rounded-full bg-[#F28B62] px-2.5 py-1 text-[11px] font-bold text-[#202923]">
                {partnerPreview.city.trim() || "Istanbul"}
              </span>
            </div>

            <div className="space-y-3 p-4">
              <div>
                <h2 className="font-display text-xl leading-snug text-[#173F35] line-clamp-1">
                  {partnerPreview.name.trim() || "Your Bakery or Kitchen"}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#4E5C53] line-clamp-2">
                  {partnerPreview.description.trim() ||
                    "Describe your fresh daily dishes, pastries, or produce boxes so local regulars recognize your craft."}
                </p>
              </div>

              <div className="border-t border-dashed border-[#DCD9CC] pt-3 space-y-1.5 text-xs text-[#4E5C53]">
                <p className="flex items-center gap-2 truncate">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#173F35]" aria-hidden="true" />
                  <span className="truncate">
                    {partnerPreview.address.trim() || "Pickup street address"},{" "}
                    {partnerPreview.city.trim() || "Istanbul"}
                  </span>
                </p>
                <p className="flex items-center gap-2 truncate font-mono-tabular">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#173F35]" aria-hidden="true" />
                  <span>{partnerPreview.phone.trim() || "+90 212 000 00 00"}</span>
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* Tactile Perforated Rescue Pass Ticket */
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#F8F6EF] text-[#202923] shadow-lg">
            <div className="relative h-36 w-full overflow-hidden bg-[#102D25]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={RESCUE_PASS_IMAGE}
                alt="Freshly baked artisan bread and croissants ready for pickup"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#102D25]/80 via-[#102D25]/15 to-transparent"
              />
              <span className="font-mono-tabular absolute left-3 top-3 rounded-full bg-[#F28B62] px-2.5 py-1 text-xs font-bold text-[#202923] shadow-xs">
                -59% OFF
              </span>
              <span className="inline-flex items-center gap-1 absolute right-3 top-3 rounded-full bg-[#173F35]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8FBF70]">
                <Ticket className="h-3 w-3" aria-hidden="true" />
                Sample Pass
              </span>
              <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
                <div className="min-w-0">
                  <p className="font-display text-lg leading-tight truncate">
                    Simit &amp; Poğaça Morning Box
                  </p>
                  <p className="text-[11px] text-[#E7F2DF]/90 truncate">
                    Altın Fırın • Kadıköy, Istanbul
                  </p>
                </div>
              </div>
            </div>

            {/* Perforated Tear Divider with Side Notches */}
            <div className="relative flex items-center justify-between px-4 py-0" aria-hidden="true">
              <span className="-ml-6 h-4 w-4 rounded-full bg-[#173F35]" />
              <span className="w-full border-t-2 border-dashed border-[#DCD9CC]" />
              <span className="-mr-6 h-4 w-4 rounded-full bg-[#173F35]" />
            </div>

            <div className="flex items-center justify-between gap-3 px-4 pb-4 pt-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4E5C53]">
                  Counter Pickup Code
                </p>
                <p className="font-mono-tabular mt-0.5 text-base font-bold tracking-wider text-[#173F35]">
                  LC-7K4M9P
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#4E5C53]">
                  <Clock className="h-3 w-3 text-[#173F35]" aria-hidden="true" />
                  19:30 – 22:00 (TRT)
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono-tabular text-[11px] text-[#4E5C53] line-through">
                  ₺320.00
                </p>
                <p className="font-mono-tabular text-xl font-bold leading-none text-[#173F35]">
                  ₺130.00
                </p>
                <p className="mt-1 text-[10px] font-semibold text-[#C84B20]">
                  Pay at counter
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 2-Tile Bento Highlights */}
        <div className="grid grid-cols-2 gap-3">
          {mode === "partner" ? (
            <>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5">
                <div className="flex items-center gap-1.5 text-[#8FBF70]">
                  <Timer className="h-4 w-4" aria-hidden="true" />
                  <span className="font-mono-tabular text-sm font-bold text-white">&lt; 60 sec</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#E7F2DF]/80">
                  Publish unsold baskets &amp; live pickup windows
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5">
                <div className="flex items-center gap-1.5 text-[#F28B62]">
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                  <span className="font-mono-tabular text-sm font-bold text-white">LC-XXXXXX</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#E7F2DF]/80">
                  Verify customer pickup codes securely at counter
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5">
                <div className="flex items-center gap-1.5 text-[#F28B62]">
                  <Percent className="h-4 w-4" aria-hidden="true" />
                  <span className="font-mono-tabular text-sm font-bold text-white">40–65% Off</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#E7F2DF]/80">
                  Fresh artisan food rescued before closing
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/10 p-3.5">
                <div className="flex items-center gap-1.5 text-[#8FBF70]">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                  <span className="font-mono-tabular text-sm font-bold text-white">₺0 Upfront</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#E7F2DF]/80">
                  Reserve free online, pay in Lira at pickup
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      {children ? <div className="relative mt-6 pt-5 border-t border-white/15">{children}</div> : null}
    </aside>
  );
}
