import {
  ArrowRight,
  CakeSlice,
  CheckCircle2,
  Clock,
  Croissant,
  Leaf,
  ShoppingBasket,
  Sparkles,
  Store,
  TrendingDown,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { FeaturedOffers } from "@/components/offers/featured-offers";
import { HeroLiveStats } from "@/components/offers/hero-live-stats";
import { HeroSearch } from "@/components/offers/hero-search";
import { Badge } from "@/components/ui/badge";
import { OfferGridSkeleton } from "@/components/ui/skeletons";
import { UI_COPY } from "@/lib/copy";
import type { OfferCategory } from "@/lib/types";

const CATEGORY_CARDS: Array<{
  key: OfferCategory;
  icon: typeof Croissant;
  accent: string;
}> = [
  { key: "BAKERY", icon: Croissant, accent: "bg-[#EFECE1] text-[#173F35]" },
  { key: "MEALS", icon: UtensilsCrossed, accent: "bg-[#E7F2DF] text-[#173F35]" },
  { key: "PASTRIES", icon: CakeSlice, accent: "bg-[#FBE5D8] text-[#9A3412]" },
  { key: "GROCERIES", icon: ShoppingBasket, accent: "bg-[#E7F2DF] text-[#173F35]" },
  { key: "OTHER", icon: Sparkles, accent: "bg-[#EFECE1] text-[#173F35]" },
];

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#DCD9CC] bg-[#F8F6EF]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Badge tone="fresh" className="mb-5">
                <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
                {UI_COPY.home.badge}
              </Badge>

              <h1 className="font-display text-4xl leading-[1.08] tracking-tight text-[#173F35] sm:text-5xl lg:text-[3.5rem]">
                {UI_COPY.home.heroTitle}
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#4E5C53] sm:text-lg">
                {UI_COPY.home.heroSubtitle}
              </p>

              <HeroSearch />

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-[#4E5C53]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#173F35]" aria-hidden="true" />
                  Pay directly in Turkish Lira at pickup
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#173F35]" aria-hidden="true" />
                  Instant pickup code
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <TrendingDown className="h-4 w-4 text-[#C84B20]" aria-hidden="true" />
                  Save 40–65% every day
                </span>
              </div>
            </div>

            {/* Editorial Visual Collage Card */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl border border-[#173F35]/15 bg-[#173F35] p-6 text-[#F8F6EF] shadow-lg">
                <div className="overflow-hidden rounded-2xl aspect-[4/3] bg-[#102D25]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=1000&q=80"
                    alt="Freshly baked artisan bread and croissants ready for rescue on LastCall"
                    className="h-full w-full object-cover"
                  />
                </div>

                <Suspense
                  fallback={
                    <div className="mt-5 grid grid-cols-3 gap-3">
                      <div className="h-[66px] rounded-2xl bg-white/10 animate-pulse" />
                      <div className="h-[66px] rounded-2xl bg-white/10 animate-pulse" />
                      <div className="h-[66px] rounded-2xl bg-white/10 animate-pulse" />
                    </div>
                  }
                >
                  <HeroLiveStats />
                </Suspense>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* POPULAR CATEGORIES */}
      <section aria-labelledby="categories-heading" className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#173F35]">
              Browse by craft
            </p>
            <h2 id="categories-heading" className="mt-1 font-display text-3xl text-[#202923]">
              Popular surplus categories
            </h2>
          </div>
          <Link
            href="/offers"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#173F35] hover:underline underline-offset-4"
          >
            View all offers
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CATEGORY_CARDS.map(({ key, icon: Icon, accent }) => (
            <Link
              key={key}
              href={`/offers?category=${key}`}
              className="group rounded-2xl border border-[#DCD9CC] bg-white p-5 transition-all duration-200 hover:border-[#173F35] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
            >
              <div
                className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${accent} transition-colors group-hover:bg-[#173F35] group-hover:text-white`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-lg text-[#202923]">
                {UI_COPY.categories[key].label}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4E5C53]">
                {UI_COPY.categories[key].subtitle}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* FEATURED LIVE OFFERS */}
      <section
        aria-labelledby="featured-heading"
        className="border-y border-[#DCD9CC] bg-[#EFECE1]/65 py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#C84B20]">
                Live Marketplace
              </p>
              <h2 id="featured-heading" className="mt-1 font-display text-3xl text-[#202923]">
                {UI_COPY.home.featuredHeading}
              </h2>
              <p className="mt-1.5 text-sm text-[#4E5C53]">{UI_COPY.home.featuredSubheading}</p>
            </div>
            <Link
              href="/offers"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#173F35] px-5 text-sm font-semibold text-white hover:bg-[#102D25] transition-colors"
            >
              Explore full marketplace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <Suspense fallback={<OfferGridSkeleton count={6} />}>
            <FeaturedOffers />
          </Suspense>
        </div>
      </section>

      {/* HOW IT WORKS (3-STEP CONVERSION FUNNEL) */}
      <section
        id="how-it-works"
        aria-labelledby="how-it-works-heading"
        className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#173F35]">
            Simple &amp; transparent
          </p>
          <h2 id="how-it-works-heading" className="mt-1 font-display text-3xl sm:text-4xl text-[#202923]">
            {UI_COPY.home.howItWorksHeading}
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {UI_COPY.home.steps.map((step, idx) => (
            <div
              key={step.number}
              className="rounded-2xl border border-[#DCD9CC] bg-white p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono-tabular inline-flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold ${
                      idx === 0
                        ? "bg-[#FBE5D8] text-[#9A3412]"
                        : idx === 1
                          ? "bg-[#EFECE1] text-[#173F35]"
                          : "bg-[#E7F2DF] text-[#173F35]"
                    }`}
                  >
                    {step.number}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#4E5C53]">
                    Step {idx + 1} of 3
                  </span>
                </div>
                <h3 className="mt-5 font-display text-xl text-[#202923]">{step.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#4E5C53]">{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* DUAL BENEFITS (CUSTOMERS & FOOD BUSINESSES) */}
      <section aria-label="Benefits for customers and food businesses" className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#DCD9CC] bg-white p-8 space-y-5">
            <Badge tone="fresh">For Customers</Badge>
            <h3 className="font-display text-2xl text-[#202923]">
              Eat better for less while cutting daily food waste
            </h3>
            <ul className="space-y-3 text-sm text-[#4E5C53]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#173F35]" aria-hidden="true" />
                <span>Save 40–65% on artisanal bread, prepared chef dinners, and market produce.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#173F35]" aria-hidden="true" />
                <span>Reserve in seconds and pay cash or card directly at pickup—no online payment friction.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#173F35]" aria-hidden="true" />
                <span>Real-time stock counts and instant pickup codes tracked in your dashboard.</span>
              </li>
            </ul>
            <div className="pt-2">
              <Link
                href="/register"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#173F35] bg-white px-5 text-sm font-semibold text-[#173F35] hover:bg-[#EFECE1] transition-colors"
              >
                Create customer account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="rounded-3xl bg-[#173F35] p-8 text-[#F8F6EF] space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8FBF70] px-3 py-1 text-xs font-bold text-[#173F35]">
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              For Food Businesses
            </span>
            <h3 className="font-display text-2xl text-white">
              {UI_COPY.home.partnerBannerTitle}
            </h3>
            <p className="text-sm leading-relaxed text-[#E7F2DF]/85">
              {UI_COPY.home.partnerBannerSubtitle}
            </p>
            <ul className="space-y-3 text-sm text-[#E7F2DF]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#8FBF70]" aria-hidden="true" />
                <span>Publish, pause, or adjust quantities in under a minute from Partner Studio.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#8FBF70]" aria-hidden="true" />
                <span>Verify reservations cleanly by pickup code and track recovered lira revenue.</span>
              </li>
            </ul>
            <div className="pt-2">
              <Link
                href="/register?role=PARTNER"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#F28B62] px-6 text-sm font-bold text-[#202923] hover:bg-[#e77b51] transition-colors"
              >
                {UI_COPY.home.partnerBannerCta}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
