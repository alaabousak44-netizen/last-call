"use client";

import {
  AlertTriangle,
  Leaf,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  ShoppingBag,
  Store,
  User as UserIcon,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/context/auth-context";
import { UI_COPY } from "@/lib/copy";

export function Navbar() {
  const { user, isLoading, authError, logout, refreshUser } = useAuth();
  const [retryingAuth, setRetryingAuth] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const [openOnPath, setOpenOnPath] = useState<string | null>(null);
  const mobileOpen = openOnPath === pathname;

  async function handleLogout() {
    await logout();
    setOpenOnPath(null);
    router.push("/");
  }

  const isPartnerRoute = pathname.startsWith("/partner");

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors ${
        isPartnerRoute
          ? "border-[#102D25] bg-[#173F35] text-white"
          : "border-[#DCD9CC] bg-[#F8F6EF]/95 text-[#202923] backdrop-blur-sm"
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8FBF70] rounded-lg"
          >
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                isPartnerRoute
                  ? "bg-[#8FBF70] text-[#173F35]"
                  : "bg-[#173F35] text-[#F8F6EF]"
              }`}
            >
              <Leaf className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-xl tracking-tight">
                {UI_COPY.brand.name}
              </span>
              {isPartnerRoute ? (
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8FBF70]">
                  Partner Studio
                </span>
              ) : null}
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            <Link
              href="/offers"
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                pathname.startsWith("/offers")
                  ? isPartnerRoute
                    ? "bg-white/15 text-white"
                    : "bg-[#EFECE1] text-[#173F35]"
                  : isPartnerRoute
                    ? "text-white/85 hover:bg-white/10 hover:text-white"
                    : "text-[#4E5C53] hover:bg-[#EFECE1] hover:text-[#202923]"
              }`}
            >
              {UI_COPY.nav.explore}
            </Link>
            <Link
              href="/#how-it-works"
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                isPartnerRoute
                  ? "text-white/85 hover:bg-white/10 hover:text-white"
                  : "text-[#4E5C53] hover:bg-[#EFECE1] hover:text-[#202923]"
              }`}
            >
              {UI_COPY.nav.howItWorks}
            </Link>
            {(!user || user.role === "PARTNER") && (
              <Link
                href={user?.role === "PARTNER" ? "/partner" : "/register?role=PARTNER"}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                  pathname === "/partner"
                    ? isPartnerRoute
                      ? "bg-white/15 text-white"
                      : "bg-[#EFECE1] text-[#173F35]"
                    : isPartnerRoute
                      ? "text-white/85 hover:bg-white/10 hover:text-white"
                      : "text-[#4E5C53] hover:bg-[#EFECE1] hover:text-[#202923]"
                }`}
              >
                {user?.role === "PARTNER" ? UI_COPY.nav.partnerDashboard : UI_COPY.nav.forPartners}
              </Link>
            )}
          </nav>
        </div>

        {/* Desktop actions */}
        <div className="hidden md:flex items-center gap-3">
          {isLoading ? (
            <div className="h-9 w-36 rounded-xl bg-black/10 animate-pulse" />
          ) : user ? (
            <>
              {user.role === "CUSTOMER" ? (
                <Link
                  href="/dashboard"
                  className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
                    pathname === "/dashboard"
                      ? "bg-[#173F35] text-white"
                      : "bg-[#E7F2DF] text-[#173F35] hover:bg-[#d8ebc9]"
                  }`}
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  {UI_COPY.nav.customerDashboard}
                </Link>
              ) : (
                <>
                  <Link
                    href="/partner"
                    className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
                      isPartnerRoute
                        ? "bg-white/15 text-white hover:bg-white/20"
                        : "bg-[#E7F2DF] text-[#173F35] hover:bg-[#d8ebc9]"
                    }`}
                  >
                    <Store className="h-4 w-4" aria-hidden="true" />
                    {UI_COPY.nav.partnerDashboard}
                  </Link>
                  <Link
                    href="/partner/offers/new"
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#F28B62] px-4 text-sm font-semibold text-[#202923] hover:bg-[#e77b51] transition-colors"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {UI_COPY.nav.newOffer}
                  </Link>
                </>
              )}

              <div
                className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-sm ${
                  isPartnerRoute
                    ? "border-white/20 bg-white/10 text-white"
                    : "border-[#DCD9CC] bg-white text-[#202923]"
                }`}
              >
                <UserIcon className="h-4 w-4 opacity-75" aria-hidden="true" />
                <span className="max-w-[120px] truncate font-medium">{user.firstName}</span>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors cursor-pointer ${
                  isPartnerRoute
                    ? "text-white/85 hover:bg-white/10 hover:text-white"
                    : "text-[#4E5C53] hover:bg-[#EFECE1] hover:text-[#202923]"
                }`}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{UI_COPY.nav.logout}</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-10 items-center rounded-xl px-4 text-sm font-semibold text-[#202923] hover:bg-[#EFECE1] transition-colors"
              >
                {UI_COPY.nav.login}
              </Link>
              <Link
                href="/register"
                className="inline-flex h-10 items-center rounded-xl bg-[#173F35] px-5 text-sm font-semibold text-white hover:bg-[#102D25] transition-colors shadow-xs"
              >
                {UI_COPY.nav.register}
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setOpenOnPath((prev) => (prev === pathname ? null : pathname))}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className={`md:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl cursor-pointer transition-colors ${
            isPartnerRoute
              ? "text-white hover:bg-white/10"
              : "text-[#202923] hover:bg-[#EFECE1]"
          }`}
        >
          {mobileOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          className={`md:hidden border-t px-4 py-4 space-y-2 ${
            isPartnerRoute
              ? "border-white/15 bg-[#102D25] text-white"
              : "border-[#DCD9CC] bg-[#F8F6EF] text-[#202923]"
          }`}
        >
          <Link
            href="/offers"
            className="block rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-black/5"
          >
            {UI_COPY.nav.explore}
          </Link>
          <Link
            href="/#how-it-works"
            className="block rounded-xl px-4 py-2.5 text-sm font-semibold hover:bg-black/5"
          >
            {UI_COPY.nav.howItWorks}
          </Link>

          {user ? (
            <div className="pt-2 border-t border-current/10 space-y-2">
              {user.role === "CUSTOMER" ? (
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 rounded-xl bg-[#173F35] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  {UI_COPY.nav.customerDashboard}
                </Link>
              ) : (
                <>
                  <Link
                    href="/partner"
                    className="flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold"
                  >
                    <Store className="h-4 w-4" aria-hidden="true" />
                    {UI_COPY.nav.partnerDashboard}
                  </Link>
                  <Link
                    href="/partner/offers/new"
                    className="flex items-center gap-2 rounded-xl bg-[#F28B62] px-4 py-2.5 text-sm font-semibold text-[#202923]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {UI_COPY.nav.newOffer}
                  </Link>
                </>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-xl px-4 py-2.5 text-left text-sm font-semibold hover:bg-black/5 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {UI_COPY.nav.logout} ({user.firstName})
              </button>
            </div>
          ) : (
            <div className="pt-2 border-t border-[#DCD9CC] grid grid-cols-2 gap-2">
              <Link
                href="/login"
                className="flex h-11 items-center justify-center rounded-xl border border-[#173F35]/25 bg-white text-sm font-semibold text-[#173F35]"
              >
                {UI_COPY.nav.login}
              </Link>
              <Link
                href="/register"
                className="flex h-11 items-center justify-center rounded-xl bg-[#173F35] text-sm font-semibold text-white"
              >
                {UI_COPY.nav.register}
              </Link>
            </div>
          )}
        </div>
      ) : null}

      {authError ? (
        <div
          role="status"
          className="border-t border-[#F59E0B]/40 bg-[#FEF3C7] text-[#78350F]"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs font-medium sm:px-6 lg:px-8">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {authError}
            </span>
            <button
              type="button"
              disabled={retryingAuth}
              onClick={() => {
                setRetryingAuth(true);
                void refreshUser().finally(() => setRetryingAuth(false));
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#78350F]/30 bg-white px-2.5 py-1 text-xs font-semibold text-[#78350F] hover:bg-[#FDE68A]/50 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              {retryingAuth ? "Retrying..." : "Retry"}
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
