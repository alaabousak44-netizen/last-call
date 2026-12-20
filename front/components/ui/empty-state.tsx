import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#DCD9CC] bg-white px-6 py-12 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFECE1] text-[#173F35]">
        {icon}
      </div>
      <h3 className="font-display text-xl text-[#202923]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#4E5C53] leading-relaxed">
        {description}
      </p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}
