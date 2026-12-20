import { Leaf, MapPin } from "lucide-react";
import Link from "next/link";
import { UI_COPY } from "@/lib/copy";

export function Footer() {
  return (
    <footer className="border-t border-[#DCD9CC] bg-[#173F35] text-[#F8F6EF]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8FBF70] text-[#173F35]">
                <Leaf className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-2xl text-white">{UI_COPY.brand.name}</span>
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-[#E7F2DF]/85">
              {UI_COPY.brand.description}
            </p>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-[#E7F2DF]">
              <MapPin className="h-3.5 w-3.5 text-[#8FBF70]" aria-hidden="true" />
              <span>Serving local kitchens across Turkey • Pay at pickup in Turkish Lira</span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8FBF70]">
              Marketplace
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F8F6EF]/85">
              <li>
                <Link href="/offers" className="hover:text-white transition-colors">
                  Explore All Offers
                </Link>
              </li>
              <li>
                <Link href="/offers?category=BAKERY" className="hover:text-white transition-colors">
                  Bakery &amp; Bread
                </Link>
              </li>
              <li>
                <Link href="/offers?category=MEALS" className="hover:text-white transition-colors">
                  Prepared Meals
                </Link>
              </li>
              <li>
                <Link href="/offers?category=PASTRIES" className="hover:text-white transition-colors">
                  Artisan Pastries
                </Link>
              </li>
              <li>
                <Link href="/offers?category=GROCERIES" className="hover:text-white transition-colors">
                  Fresh Groceries
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8FBF70]">
              Accounts
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#F8F6EF]/85">
              <li>
                <Link href="/login" className="hover:text-white transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-white transition-colors">
                  Customer Registration
                </Link>
              </li>
              <li>
                <Link href="/register?role=PARTNER" className="hover:text-white transition-colors">
                  Register Your Business
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-white transition-colors">
                  Customer Dashboard
                </Link>
              </li>
              <li>
                <Link href="/partner" className="hover:text-white transition-colors">
                  Partner Studio
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/15 pt-6 text-xs text-[#E7F2DF]/70 sm:flex-row sm:items-center">
          <p>LastCall Food Surplus Marketplace — Built for local food waste reduction.</p>
          <p>Prices displayed in Turkish Lira (₺ TRY), stored accurately in kuruş.</p>
        </div>
      </div>
    </footer>
  );
}
