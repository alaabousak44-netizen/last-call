import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterClient } from "@/components/auth/register-client";

export const metadata: Metadata = {
  title: "Create Account",
  description:
    "Join LastCall to rescue discounted surplus food across Turkey or register your local food business.",
};

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 overflow-hidden rounded-[28px] border border-[#DCD9CC] bg-white lg:grid-cols-12">
            <div className="h-[620px] bg-[#173F35]/90 animate-pulse lg:col-span-5" />
            <div className="h-[620px] bg-white animate-pulse lg:col-span-7" />
          </div>
        </div>
      }
    >
      <RegisterClient />
    </Suspense>
  );
}
