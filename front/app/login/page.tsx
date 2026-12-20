import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginClient } from "@/components/auth/login-client";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to LastCall to manage your surplus food reservations, pickup codes, or Partner Studio.",
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 overflow-hidden rounded-[28px] border border-[#DCD9CC] bg-white lg:grid-cols-12">
            <div className="h-[520px] bg-[#173F35]/90 animate-pulse lg:col-span-5" />
            <div className="h-[520px] bg-white animate-pulse lg:col-span-7" />
          </div>
        </div>
      }
    >
      <LoginClient />
    </Suspense>
  );
}
