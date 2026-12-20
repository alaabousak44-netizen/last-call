import type { ReactNode } from "react";

type BadgeTone = "forest" | "fresh" | "coral" | "neutral" | "amber" | "danger";

const TONE_CLASSES: Record<BadgeTone, string> = {
  forest: "bg-[#173F35] text-white",
  fresh: "bg-[#E7F2DF] text-[#173F35] border border-[#8FBF70]/50",
  coral: "bg-[#F28B62] text-[#202923]",
  neutral: "bg-[#EFECE1] text-[#202923] border border-[#DCD9CC]",
  amber: "bg-[#FEF3C7] text-[#78350F] border border-[#F59E0B]/40",
  danger: "bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]",
};

export function Badge({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tracking-tight whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
