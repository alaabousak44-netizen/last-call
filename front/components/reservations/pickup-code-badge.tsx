"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function PickupCodeBadge({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  }

  return (
    <div className="inline-flex items-center gap-2 rounded-xl border border-[#173F35]/20 bg-[#F8F6EF] px-3 py-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4E5C53]">
        Code
      </span>
      <span className="font-mono-tabular text-sm font-bold tracking-wider text-[#173F35]">
        {code}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? `Copied pickup code ${code}` : `Copy pickup code ${code}`}
        className="ml-0.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#173F35] hover:bg-[#E7F2DF] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173F35]"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-[#173F35]" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
