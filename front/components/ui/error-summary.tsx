"use client";

import { AlertCircle } from "lucide-react";
import { useEffect, useRef } from "react";

export interface FormErrorItem {
  fieldId?: string;
  message: string;
}

export function ErrorSummary({
  title = "Please review the following issues",
  errors,
}: {
  title?: string;
  errors: FormErrorItem[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (errors.length > 0 && containerRef.current) {
      containerRef.current.focus();
    }
  }, [errors]);

  if (errors.length === 0) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      role="alert"
      tabIndex={-1}
      aria-labelledby="form-error-summary-heading"
      className="rounded-xl border border-[#B91C1C]/35 bg-[#FEF2F2] p-4 text-[#7F1D1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C]"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-[#B91C1C]" aria-hidden="true" />
        <div className="space-y-1.5 text-sm">
          <h2 id="form-error-summary-heading" className="font-semibold text-[#7F1D1D]">
            {title}
          </h2>
          <ul className="list-disc pl-4 space-y-1">
            {errors.map((err, index) => (
              <li key={`${err.fieldId ?? "general"}-${index}`}>
                {err.fieldId ? (
                  <a
                    href={`#${err.fieldId}`}
                    className="underline underline-offset-2 font-medium hover:text-[#991B1B]"
                  >
                    {err.message}
                  </a>
                ) : (
                  <span>{err.message}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
