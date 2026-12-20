"use client";

import { MapPin, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { UI_COPY } from "@/lib/copy";

export function HeroSearch() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (city.trim()) params.set("city", city.trim());
    const qs = params.toString();
    router.push(`/offers${qs ? `?${qs}` : ""}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-8 rounded-2xl border border-[#DCD9CC] bg-white p-2 shadow-sm sm:flex sm:items-center sm:gap-2"
      role="search"
      aria-label="Search surplus food offers"
    >
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
          aria-hidden="true"
        />
        <label htmlFor="hero-search-query" className="sr-only">
          Search offers or businesses
        </label>
        <input
          id="hero-search-query"
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={UI_COPY.home.searchPlaceholder}
          className="h-12 w-full rounded-xl bg-transparent pl-10 pr-3 text-sm text-[#202923] placeholder:text-[#4E5C53]/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
        />
      </div>

      <div className="hidden h-7 w-px bg-[#DCD9CC] sm:block" aria-hidden="true" />

      <div className="relative mt-2 sm:mt-0 sm:w-44">
        <MapPin
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4E5C53]"
          aria-hidden="true"
        />
        <label htmlFor="hero-search-city" className="sr-only">
          Filter by city
        </label>
        <input
          id="hero-search-city"
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City (e.g. Istanbul)"
          className="h-12 w-full rounded-xl bg-[#F8F6EF] sm:bg-transparent pl-10 pr-3 text-sm text-[#202923] placeholder:text-[#4E5C53]/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
        />
      </div>

      <button
        type="submit"
        className="mt-2 h-12 w-full rounded-xl bg-[#173F35] px-6 text-sm font-semibold text-white hover:bg-[#102D25] transition-colors cursor-pointer sm:mt-0 sm:w-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35] focus-visible:ring-offset-2"
      >
        {UI_COPY.home.searchCta}
      </button>
    </form>
  );
}
